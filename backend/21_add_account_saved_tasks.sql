CREATE TABLE IF NOT EXISTS user_saved_tasks (
 user_id VARCHAR(20) NOT NULL,
 task_hash CHAR(64) NOT NULL,
 task_json LONGTEXT NOT NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY (user_id, task_hash),
 CONSTRAINT fk_saved_task_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS user_saved_task_imports (
 user_id VARCHAR(20) NOT NULL,
 source_hash CHAR(64) NOT NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY (user_id, source_hash),
 CONSTRAINT fk_saved_import_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
