const db = require("../db");

const sql = `
    CREATE TABLE IF NOT EXISTS temple (
        id INT NOT NULL AUTO_INCREMENT,
        full_name VARCHAR(150) NOT NULL,
        phone VARCHAR(20) NOT NULL,
        state VARCHAR(100) NOT NULL,
        city VARCHAR(100) NOT NULL,
        submitter_type ENUM('devotee', 'temple_management') NOT NULL,
        temple_name VARCHAR(200) NOT NULL,
        deity VARCHAR(150) NULL,
        temple_address VARCHAR(500) NULL,
        details TEXT NULL,
        server_temple_id BIGINT UNSIGNED NULL,
        status ENUM('pending', 'reviewed', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_temple_server_id (server_temple_id),
        INDEX idx_temple_status_created_at (status, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
`;

db.query(sql, (error) => {
    if (error) {
        console.error("Unable to create temple table:", error);
        process.exitCode = 1;
    } else {
        console.log("Temple table is ready.");
    }

    db.end(() => process.exit(process.exitCode || 0));
});
