const db = require("../db");

const finish = (error) => {
    if (error) {
        console.error("Unable to prepare temple mirror column:", error);
        process.exitCode = 1;
    } else {
        console.log("Temple mirror column is ready.");
    }

    db.end(() => process.exit(process.exitCode || 0));
};

db.query(
    "ALTER TABLE temple ADD COLUMN server_temple_id BIGINT UNSIGNED NULL",
    (columnError) => {
        if (columnError && columnError.code !== "ER_DUP_FIELDNAME") {
            return finish(columnError);
        }

        db.query(
            "CREATE UNIQUE INDEX uq_temple_server_id ON temple (server_temple_id)",
            (indexError) => {
                if (indexError && indexError.code !== "ER_DUP_KEYNAME") {
                    return finish(indexError);
                }

                finish();
            }
        );
    }
);
