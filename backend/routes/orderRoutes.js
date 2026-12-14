const express = require("express");
const db = require("../db");
const twilio = require("twilio");

const router = express.Router();

const ensureNotificationsTable = async () => {
    try {
        await db.promise().query(`
            CREATE TABLE IF NOT EXISTS notifications (
                id INT NOT NULL AUTO_INCREMENT,
                user_id INT NOT NULL,
                title VARCHAR(150) NOT NULL,
                message TEXT NOT NULL,
                type VARCHAR(50) DEFAULT 'order',
                is_read TINYINT(1) DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (id),
                KEY idx_notifications_user (user_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        `);
    } catch (error) {
        console.error("NOTIFICATIONS TABLE INIT ERROR:", error);
    }
};

const createOrderNotification = async ({ userId, title, message, type = "order" }) => {
    if (!userId) return null;

    try {
        await ensureNotificationsTable();
        const [result] = await db.promise().query(
            `INSERT INTO notifications (user_id, title, message, type)
             VALUES (?, ?, ?, ?)`,
            [userId, title, message, type]
        );

        return result.insertId;
    } catch (error) {
        console.error("CREATE ORDER NOTIFICATION ERROR:", error);
        return null;
    }
};

const sendSmsConfirmation = async ({ phone, customerName, orderId, total }) => {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const from = process.env.TWILIO_FROM_NUMBER || "+17372508034";
    const countryCode = process.env.TWILIO_COUNTRY_CODE || "91";
    const contentSid = process.env.TWILIO_CONTENT_SID;

    if (!accountSid || !authToken || !from) {
        console.warn("SMS confirmation skipped: Twilio environment variables are not configured");
        return;
    }

    let recipient = String(phone).replace(/\D/g, "");
    if (recipient.length === 10 && countryCode) {
        recipient = `${countryCode}${recipient}`;
    }
    if (!recipient) {
        console.warn("SMS confirmation skipped: customer phone number is invalid");
        return;
    }

    const client = twilio(accountSid, authToken);

    const message = {
        from,
        to: `+${recipient}`,
    };

    if (contentSid) {
        message.contentSid = contentSid;
        message.contentVariables = JSON.stringify({
            1: customerName,
            2: String(orderId),
            3: `INR ${Number(total).toLocaleString("en-IN")}`,
        });
    } else {
        message.body = `Hello ${customerName}, your order #${orderId} has been placed successfully. Total: INR ${Number(total).toLocaleString("en-IN")}. Thank you for shopping with us!`;
    }

    await client.messages.create(message);
};

const normalizePhoneNumber = (phone, countryCode) => {
    const rawPhone = String(phone || "").trim();
    const digits = rawPhone.replace(/\D/g, "");
    const countryDigits = String(countryCode || "").replace(/\D/g, "");

    let internationalDigits = digits;
    if (digits.length === 10 && countryDigits) {
        internationalDigits = `${countryDigits}${digits}`;
    } else if (digits.length === 11 && digits.startsWith("0") && countryDigits) {
        internationalDigits = `${countryDigits}${digits.slice(1)}`;
    }

    if (internationalDigits.length < 8 || internationalDigits.length > 15) {
        throw new Error("Customer phone number is invalid");
    }

    return `+${internationalDigits}`;
};

const sendWhatsAppOrderReceipt = async ({
    phone,
    customerName,
    orderId,
    items,
    total,
    paymentMethod,
}) => {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const sender = process.env.TWILIO_WHATSAPP_FROM;
    const contentSid = process.env.TWILIO_WHATSAPP_CONTENT_SID;

    if (!accountSid || !authToken || !sender || !contentSid) {
        const error = new Error("WhatsApp receipt configuration is incomplete");
        error.code = "WHATSAPP_CONFIG_INCOMPLETE";
        throw error;
    }

    const senderNumber = String(sender).replace(/^whatsapp:/i, "").replace(/\s+/g, "").trim();
    if (!/^\+[1-9]\d{7,14}$/.test(senderNumber)) {
        const error = new Error("WhatsApp sender must be an E.164 phone number");
        error.code = "WHATSAPP_SENDER_INVALID";
        throw error;
    }

    if (!/^HX[0-9a-f]{32}$/i.test(contentSid)) {
        const error = new Error("WhatsApp template SID must be a Twilio Content SID");
        error.code = "WHATSAPP_TEMPLATE_INVALID";
        throw error;
    }

    const recipient = normalizePhoneNumber(
        phone,
        process.env.TWILIO_WHATSAPP_COUNTRY_CODE || process.env.TWILIO_COUNTRY_CODE || "91"
    );
    const formatAmount = (amount) => Number(amount).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
    const itemDetails = items.map((item) => {
        const quantity = Number(item.quantity);
        const lineTotal = Number(item.price) * quantity;
        return `${item.name} x ${quantity} - INR ${formatAmount(lineTotal)}`;
    }).join("\n");

    const client = twilio(accountSid, authToken);
    await client.messages.create({
        from: `whatsapp:${senderNumber}`,
        to: `whatsapp:${recipient}`,
        contentSid,
        contentVariables: JSON.stringify({
            1: customerName,
            2: String(orderId),
            3: itemDetails,
            4: `INR ${formatAmount(total)}`,
            5: paymentMethod,
        }),
    });
};

router.post("/", async (req, res) => {
    const {
        user_id: userId,
        customer_name: customerName,
        email,
        phone,
        address,
        city,
        state,
        pincode,
        payment_method: paymentMethod,
        send_whatsapp_receipt: sendWhatsAppReceipt,
    } = req.body;

    if (!userId || !customerName || !email || !phone || !address || !city || !state || !pincode || !paymentMethod) {
        return res.status(400).json({ message: "All checkout details are required" });
    }

    const connection = await db.promise().getConnection();

    try {
        const [cart] = await connection.query(`
            SELECT c.product_id, c.quantity, p.name, p.price
            FROM cart_items c
            INNER JOIN products p ON c.product_id = p.id
            WHERE c.user_id = ?
        `, [userId]);

        if (cart.length === 0) {
            return res.status(400).json({ message: "Your cart is empty" });
        }

        const total = cart.reduce(
            (sum, item) => sum + Number(item.price) * Number(item.quantity),
            0
        );

        await connection.beginTransaction();
        const [result] = await connection.query(`
            INSERT INTO orders
            (user_id, total_amount, payment_method, payment_status, order_status,
             shipping_name, shipping_phone, shipping_address, shipping_city,
             shipping_state, shipping_pincode)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            userId,
            total,
            paymentMethod,
            "Pending",
            "Pending",
            customerName,
            phone,
            address,
            city,
            state,
            pincode,
        ]);

        await connection.query(`
            INSERT INTO order_items
            (order_id, product_id, quantity, price, total)
            VALUES ?
        `, [cart.map((item) => [
            result.insertId,
            item.product_id,
            item.quantity,
            item.price,
            Number(item.price) * Number(item.quantity),
        ])]);

        await connection.query("DELETE FROM cart_items WHERE user_id = ?", [userId]);
        await connection.commit();

        await createOrderNotification({
            userId,
            title: "Order placed",
            message: `Your order #${result.insertId} has been placed successfully. We will update it as it moves forward.`,
            type: "order",
        });

        let smsSent = false;
        try {
            await sendSmsConfirmation({
                phone,
                customerName,
                orderId: result.insertId,
                total,
            });
            smsSent = true;
        } catch (smsError) {
            console.error("SMS CONFIRMATION ERROR:", smsError.message);
        }

        let whatsappSent = false;
        let whatsappMessage = "";
        if (sendWhatsAppReceipt === true) {
            try {
                await sendWhatsAppOrderReceipt({
                    phone,
                    customerName,
                    orderId: result.insertId,
                    items: cart,
                    total,
                    paymentMethod,
                });
                whatsappSent = true;
                whatsappMessage = "Your itemized WhatsApp receipt was sent.";
            } catch (whatsappError) {
                console.error("WHATSAPP ORDER RECEIPT ERROR:", whatsappError.message);
                if (whatsappError.code === "WHATSAPP_CONFIG_INCOMPLETE") {
                    whatsappMessage = "Order placed, but WhatsApp is not configured on the backend.";
                } else if (whatsappError.code === "WHATSAPP_SENDER_INVALID") {
                    whatsappMessage = "Order placed, but the Twilio WhatsApp sender number is invalid.";
                } else if (whatsappError.code === "WHATSAPP_TEMPLATE_INVALID") {
                    whatsappMessage = "Order placed, but the WhatsApp template SID must be the approved Twilio Content SID (starts with HX).";
                } else {
                    whatsappMessage = "Order placed, but WhatsApp could not send the receipt. Check the Twilio sender, template, and recipient setup.";
                }
            }
        }

        res.status(201).json({
            message: "Order placed successfully",
            sms_sent: smsSent,
            whatsapp_requested: sendWhatsAppReceipt === true,
            whatsapp_sent: whatsappSent,
            whatsapp_message: whatsappMessage,
            order: { id: result.insertId, total },
        });
    } catch (error) {
        await connection.rollback();
        console.error("CREATE ORDER ERROR:", error);
        res.status(500).json({ message: "Unable to place order" });
    } finally {
        connection.release();
    }
});

router.get("/", async (req, res) => {
    const userId = req.query.user_id;

    try {
        let query = `
            SELECT id, user_id, total_amount AS total,
                   payment_method, payment_status,
                   order_status AS status,
                   shipping_name AS customer_name,
                   created_at
            FROM orders
        `;
        const params = [];

        if (userId) {
            query += " WHERE user_id = ?";
            params.push(userId);
        }

        query += " ORDER BY created_at DESC";

        const [orders] = await db.promise().query(query, params);
        res.json(orders);
    } catch (error) {
        console.error("GET ORDERS ERROR:", error);
        res.status(500).json({ message: "Unable to fetch orders" });
    }
});

router.get("/user/:userId", async (req, res) => {
    try {
        const [orders] = await db.promise().query(
            `SELECT id, user_id, total_amount AS total,
                    payment_method, payment_status,
                    order_status AS status,
                    shipping_name AS customer_name,
                    created_at
             FROM orders
             WHERE user_id = ?
             ORDER BY created_at DESC`,
            [req.params.userId]
        );

        res.json(orders);
    } catch (error) {
        console.error("GET USER ORDERS ERROR:", error);
        res.status(500).json({ message: "Unable to fetch user orders" });
    }
});

router.get("/items", async (req, res) => {
    try {
        const [items] = await db.promise().query(
            `SELECT oi.id, oi.order_id, oi.product_id,
                    COALESCE(p.name, CONCAT('Product #', oi.product_id)) AS product_name,
                    p.image AS product_image,
                    oi.quantity,
                    oi.price, oi.total, o.shipping_name AS customer_name,
                    o.created_at
             FROM order_items oi
             LEFT JOIN orders o ON o.id = oi.order_id
             LEFT JOIN products p ON p.id = oi.product_id
             ORDER BY oi.created_at DESC`
        );
        res.json(items);
    } catch (error) {
        console.error("GET ORDER ITEMS ERROR:", error);
        res.status(500).json({ message: "Unable to fetch order items" });
    }
});

router.get("/notifications", async (req, res) => {
    const userId = req.query.user_id;

    if (!userId) {
        return res.status(400).json({ message: "User ID is required" });
    }

    try {
        await ensureNotificationsTable();
        const [notifications] = await db.promise().query(
            `SELECT id, user_id, title, message, type, is_read, created_at
             FROM notifications
             WHERE user_id = ?
             ORDER BY created_at DESC
             LIMIT 20`,
            [userId]
        );

        res.json(notifications);
    } catch (error) {
        console.error("GET NOTIFICATIONS ERROR:", error);
        res.status(500).json({ message: "Unable to fetch notifications" });
    }
});

router.get("/:id/items", async (req, res) => {
    try {
        const [items] = await db.promise().query(
            `SELECT oi.id, oi.order_id, oi.product_id,
                    COALESCE(p.name, CONCAT('Product #', oi.product_id)) AS product_name,
                    p.image AS product_image,
                    oi.quantity,
                    oi.price, oi.total, o.shipping_name AS customer_name,
                    o.created_at
             FROM order_items oi
             LEFT JOIN orders o ON o.id = oi.order_id
             LEFT JOIN products p ON p.id = oi.product_id
             WHERE oi.order_id = ?
             ORDER BY oi.created_at DESC`,
            [req.params.id]
        );

        res.json(items);
    } catch (error) {
        console.error("GET ORDER DETAILS ERROR:", error);
        res.status(500).json({ message: "Unable to fetch order details" });
    }
});

router.put("/:id", async (req, res) => {
    const { status } = req.body;
    const nextStatus = String(status || "").trim();

    if (!nextStatus) {
        return res.status(400).json({ message: "Order status is required" });
    }

    try {
        const [existingOrder] = await db.promise().query(
            "SELECT user_id, order_status, payment_status FROM orders WHERE id = ?",
            [req.params.id]
        );

        if (existingOrder.length === 0) {
            return res.status(404).json({ message: "Order not found" });
        }

        const currentOrder = existingOrder[0];
        let paymentStatus = currentOrder.payment_status;
        let notificationTitle = `Order status updated to ${nextStatus}`;
        let notificationMessage = `Your order #${req.params.id} is now ${nextStatus}.`;

        if (nextStatus === "Delivered") {
            paymentStatus = "Success";
            notificationTitle = "Order delivered";
            notificationMessage = `Your order #${req.params.id} has been delivered. Payment status updated to Success.`;
        }

        if (nextStatus === "Cancelled") {
            paymentStatus = "Failed";
            notificationTitle = "Order cancelled";
            notificationMessage = `Your order #${req.params.id} has been cancelled.`;
        }

        const [result] = await db.promise().query(
            nextStatus === "Delivered" || nextStatus === "Cancelled"
                ? "UPDATE orders SET order_status = ?, payment_status = ? WHERE id = ?"
                : "UPDATE orders SET order_status = ? WHERE id = ?",
            nextStatus === "Delivered" || nextStatus === "Cancelled"
                ? [nextStatus, paymentStatus, req.params.id]
                : [nextStatus, req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: "Order not found" });
        }

        await createOrderNotification({
            userId: currentOrder.user_id,
            title: notificationTitle,
            message: notificationMessage,
            type: "order",
        });

        res.json({
            message: "Order status updated",
            order_status: nextStatus,
            payment_status: paymentStatus,
        });
    } catch (error) {
        console.error("UPDATE ORDER ERROR:", error);
        res.status(500).json({ message: "Unable to update order" });
    }
});

router.delete("/:id", async (req, res) => {
    try {
        const [result] = await db.promise().query(
            "DELETE FROM orders WHERE id = ?",
            [req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: "Order not found" });
        }

        res.json({ message: "Order deleted successfully" });
    } catch (error) {
        console.error("DELETE ORDER ERROR:", error);
        res.status(500).json({ message: "Unable to delete order" });
    }
});

module.exports = router;