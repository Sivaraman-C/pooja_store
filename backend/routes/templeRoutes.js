const express = require("express");
const mysql = require("mysql2");
const db = require("../db");

const router = express.Router();
const localMirrorEnabled = process.env.TEMPLE_LOCAL_MIRROR === "true";
const localDb = localMirrorEnabled
    ? mysql.createPool({
        host: process.env.LOCAL_DB_HOST || "127.0.0.1",
        user: process.env.LOCAL_DB_USER || "root",
        password: process.env.LOCAL_DB_PASSWORD || "",
        database: process.env.LOCAL_DB_NAME || "devaloka",
        port: Number.parseInt(process.env.LOCAL_DB_PORT || "3306", 10),
        waitForConnections: true,
        connectionLimit: 5,
        queueLimit: 0,
    })
    : null;

const requiredText = (value, maxLength) => (
    typeof value === "string" && value.trim().length > 0 && value.trim().length <= maxLength
);

const isOptionalText = (value, maxLength) => (
    value === undefined ||
    value === null ||
    (typeof value === "string" && value.trim().length <= maxLength)
);

const requireAdmin = (req, res, next) => {
    if (!["admin", "super_admin"].includes(req.headers["x-user-role"])) {
        return res.status(403).json({ message: "You do not have permission." });
    }

    next();
};

const getTempleId = (value) => (
    /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) && Number(value) > 0
        ? Number(value)
        : null
);

router.get("/admin", requireAdmin, (req, res) => {
    const sql = `
        SELECT
            id,
            full_name AS fullName,
            phone,
            state,
            city,
            submitter_type AS submitterType,
            temple_name AS name,
            deity,
            temple_address AS address,
            details,
            status,
            created_at AS createdAt
        FROM temple
        ORDER BY created_at DESC
    `;

    db.query(sql, (error, temples) => {
        if (error) {
            console.error("GET ADMIN TEMPLES ERROR:", error);
            return res.status(500).json({ message: "Unable to load temples." });
        }

        res.json({ temples });
    });
});

router.get("/", (req, res) => {
    const sql = `
        SELECT
            id,
            temple_name AS name,
            state,
            city,
            deity,
            temple_address AS address,
            details,
            created_at
        FROM temple
        WHERE status <> 'rejected'
        ORDER BY created_at DESC
    `;

    db.query(sql, (error, temples) => {
        if (error) {
            console.error("GET TEMPLE SUGGESTIONS ERROR:", error);
            return res.status(500).json({ message: "Unable to load temple suggestions right now." });
        }

        res.json({ temples });
    });
});

router.put("/:id", requireAdmin, (req, res) => {
    const id = getTempleId(req.params.id);
    const { name, state, city, deity, address, details, status } = req.body || {};
    const validStatuses = ["pending", "reviewed", "approved", "rejected"];

    if (
        !id ||
        !requiredText(name, 200) ||
        !requiredText(state, 100) ||
        !requiredText(city, 100) ||
        !isOptionalText(deity, 150) ||
        !isOptionalText(address, 500) ||
        !isOptionalText(details, 2000) ||
        !validStatuses.includes(status)
    ) {
        return res.status(400).json({ message: "Please check the temple details and status." });
    }

    const sql = `
        UPDATE temple
        SET temple_name = ?, state = ?, city = ?, deity = ?, temple_address = ?, details = ?, status = ?
        WHERE id = ?
    `;

    db.query(
        sql,
        [
            name.trim(),
            state.trim(),
            city.trim(),
            typeof deity === "string" ? deity.trim() || null : null,
            typeof address === "string" ? address.trim() || null : null,
            typeof details === "string" ? details.trim() || null : null,
            status,
            id,
        ],
        (error, result) => {
            if (error) {
                console.error("UPDATE TEMPLE ERROR:", error);
                return res.status(500).json({ message: "Unable to update the temple." });
            }
            if (!result.affectedRows) {
                return res.status(404).json({ message: "Temple not found." });
            }

            res.json({ message: "Temple updated successfully." });
        }
    );
});

router.delete("/:id", requireAdmin, (req, res) => {
    const id = getTempleId(req.params.id);
    if (!id) {
        return res.status(400).json({ message: "Invalid temple ID." });
    }

    db.query("DELETE FROM temple WHERE id = ?", [id], (error, result) => {
        if (error) {
            console.error("DELETE TEMPLE ERROR:", error);
            return res.status(500).json({ message: "Unable to delete the temple." });
        }
        if (!result.affectedRows) {
            return res.status(404).json({ message: "Temple not found." });
        }

        res.json({ message: "Temple deleted successfully." });
    });
});

router.post("/", (req, res) => {
    const {
        fullName,
        phone,
        state,
        city,
        submitterType,
        templeName,
        deity,
        templeAddress,
        details,
    } = req.body || {};

    if (
        !requiredText(fullName, 150) ||
        !requiredText(phone, 20) ||
        !/^(?:\+?91[\s-]?)?[6-9]\d{9}$/.test(phone.trim()) ||
        !requiredText(state, 100) ||
        !requiredText(city, 100) ||
        !["devotee", "temple_management"].includes(submitterType) ||
        !requiredText(templeName, 200) ||
        !isOptionalText(deity, 150) ||
        !isOptionalText(templeAddress, 500) ||
        !isOptionalText(details, 2000)
    ) {
        return res.status(400).json({ message: "Please check the required temple suggestion details." });
    }

    const sql = `
        INSERT INTO temple
        (full_name, phone, state, city, submitter_type, temple_name, deity, temple_address, details)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    db.query(
        sql,
        [
            fullName.trim(),
            phone.trim(),
            state.trim(),
            city.trim(),
            submitterType,
            templeName.trim(),
            typeof deity === "string" ? deity.trim() || null : null,
            typeof templeAddress === "string" ? templeAddress.trim() || null : null,
            typeof details === "string" ? details.trim() || null : null,
        ],
        (error, result) => {
            if (error) {
                console.error("CREATE TEMPLE SUGGESTION ERROR:", error);
                return res.status(500).json({ message: "Unable to save the temple suggestion right now." });
            }

            const sendSuccess = () => res.status(201).json({
                message: "Temple suggestion submitted successfully.",
                templeId: result.insertId,
                temple: {
                    id: result.insertId,
                    name: templeName.trim(),
                    state: state.trim(),
                    city: city.trim(),
                    deity: deity?.trim() || "",
                    address: templeAddress?.trim() || "",
                    details: details?.trim() || "",
                },
            });

            if (!localDb) {
                return sendSuccess();
            }

            const mirrorSql = `
                INSERT INTO temple
                (
                    server_temple_id, full_name, phone, state, city, submitter_type,
                    temple_name, deity, temple_address, details
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `;

            localDb.query(
                mirrorSql,
                [
                    result.insertId,
                    fullName.trim(),
                    phone.trim(),
                    state.trim(),
                    city.trim(),
                    submitterType,
                    templeName.trim(),
                    typeof deity === "string" ? deity.trim() || null : null,
                    typeof templeAddress === "string" ? templeAddress.trim() || null : null,
                    typeof details === "string" ? details.trim() || null : null,
                ],
                (mirrorError) => {
                    if (!mirrorError) {
                        return sendSuccess();
                    }

                    console.error("MIRROR TEMPLE SUGGESTION ERROR:", mirrorError);
                    db.query("DELETE FROM temple WHERE id = ?", [result.insertId], (rollbackError) => {
                        if (rollbackError) {
                            console.error("TEMPLE SERVER WRITE ROLLBACK ERROR:", rollbackError);
                            return res.status(500).json({
                                message: "The server copy was saved, but the local database copy failed and could not be rolled back. Contact support before retrying.",
                            });
                        }

                        return res.status(503).json({
                            message: "Unable to save the temple suggestion to both databases. The server copy was rolled back; please try again.",
                        });
                    });
                }
            );
        }
    );
});

module.exports = router;
