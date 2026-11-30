
export const DATABASE_VERSION = 2

export const migrations = [
  {
    toVersion: 1,
    statements: [
      `CREATE TABLE IF NOT EXISTS storage_test (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        message TEXT NOT NULL,
        created_at TEXT NOT NULL
      );`,
    ],
  },
  {
    toVersion: 2,
    statements: [
      // Catálogo de productos
      `CREATE TABLE products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL CHECK (length(trim(name)) > 0),
        brand TEXT,
        presentation TEXT,
        barcode TEXT,
        is_active INTEGER NOT NULL DEFAULT 1
          CHECK (is_active IN (0, 1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );`,

      // Días asignados a cada producto
      `CREATE TABLE product_review_days (
        product_id INTEGER NOT NULL,
        day_of_week INTEGER NOT NULL
          CHECK (day_of_week IN (1, 2, 3, 4, 5, 6, 7)),
        PRIMARY KEY (product_id, day_of_week),
        FOREIGN KEY (product_id)
          REFERENCES products(id) ON DELETE RESTRICT
      );`,

      // Lotes y fechas de vencimiento
      `CREATE TABLE lots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL,
        expiration_date TEXT NOT NULL
          CHECK (
            expiration_date GLOB
              '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
            AND date(expiration_date, '+0 days')
              IS expiration_date
          ),
        lot_code TEXT,
        quantity INTEGER
          CHECK (
            quantity IS NULL OR
            (typeof(quantity) = 'integer' AND quantity >= 0)
          ),
        is_active INTEGER NOT NULL DEFAULT 1
          CHECK (is_active IN (0, 1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE (id, product_id),
        FOREIGN KEY (product_id)
          REFERENCES products(id) ON DELETE RESTRICT
      );`,

      // Jornadas de revisión
      `CREATE TABLE inventory_reviews (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        review_date TEXT NOT NULL
          CHECK (
            review_date GLOB
              '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
            AND date(review_date, '+0 days') IS review_date
          ),
        day_of_week INTEGER NOT NULL
          CHECK (day_of_week IN (1, 2, 3, 4, 5, 6, 7)),
        status TEXT NOT NULL DEFAULT 'in_progress'
          CHECK (
            status IN ('in_progress', 'completed', 'cancelled')
          ),
        started_at TEXT NOT NULL,
        completed_at TEXT,
        notes TEXT,
        CHECK (
          status <> 'completed' OR completed_at IS NOT NULL
        )
      );`,

      // Productos incluidos en cada revisión
      `CREATE TABLE review_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        review_id INTEGER NOT NULL,
        product_id INTEGER NOT NULL,
        observed_status TEXT NOT NULL DEFAULT 'pending'
          CHECK (
            observed_status IN (
              'pending',
              'ok',
              'out_of_stock',
              'needs_attention'
            )
          ),
        reviewed_at TEXT,
        notes TEXT,
        UNIQUE (review_id, product_id),
        UNIQUE (id, product_id),
        CHECK (
          (observed_status = 'pending' AND reviewed_at IS NULL)
          OR
          (observed_status <> 'pending' AND reviewed_at IS NOT NULL)
        ),
        FOREIGN KEY (review_id)
          REFERENCES inventory_reviews(id) ON DELETE RESTRICT,
        FOREIGN KEY (product_id)
          REFERENCES products(id) ON DELETE RESTRICT
      );`,

      // Copias históricas de los lotes observados
      `CREATE TABLE review_item_lots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        review_item_id INTEGER NOT NULL,
        lot_id INTEGER NOT NULL,
        product_id INTEGER NOT NULL,
        expiration_date_snapshot TEXT NOT NULL
          CHECK (
            expiration_date_snapshot GLOB
              '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
            AND date(expiration_date_snapshot, '+0 days')
              IS expiration_date_snapshot
          ),
        lot_code_snapshot TEXT,
        quantity_snapshot INTEGER
          CHECK (
            quantity_snapshot IS NULL OR
            (
              typeof(quantity_snapshot) = 'integer'
              AND quantity_snapshot >= 0
            )
          ),
        UNIQUE (review_item_id, lot_id),
        FOREIGN KEY (review_item_id, product_id)
          REFERENCES review_items(id, product_id)
          ON DELETE RESTRICT,
        FOREIGN KEY (lot_id, product_id)
          REFERENCES lots(id, product_id)
          ON DELETE RESTRICT
      );`,

      // Índices
      `CREATE INDEX idx_products_name
        ON products(name COLLATE NOCASE);`,

      `CREATE INDEX idx_products_barcode
        ON products(barcode);`,

      `CREATE INDEX idx_product_review_days_day
        ON product_review_days(day_of_week, product_id);`,

      `CREATE INDEX idx_lots_product
        ON lots(product_id, is_active);`,

      `CREATE INDEX idx_lots_expiration
        ON lots(is_active, expiration_date);`,

      `CREATE INDEX idx_inventory_reviews_date
        ON inventory_reviews(review_date);`,

      `CREATE INDEX idx_review_items_product
        ON review_items(product_id);`,

      `CREATE INDEX idx_review_items_status
        ON review_items(review_id, observed_status);`,

      `CREATE INDEX idx_review_item_lots_lot
        ON review_item_lots(lot_id, product_id);`,
    ],
  },
]