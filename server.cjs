var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// server.ts
var server_exports = {};
__export(server_exports, {
  startServer: () => startServer
});
module.exports = __toCommonJS(server_exports);
var import_path5 = __toESM(require("path"), 1);
var import_fs4 = __toESM(require("fs"), 1);
var import_url = require("url");
var import_express18 = __toESM(require("express"), 1);

// src/server/container.ts
var import_path4 = __toESM(require("path"), 1);

// src/infrastructure/database/sqliteDb.ts
var import_sql = __toESM(require("sql.js"), 1);
var import_fs = __toESM(require("fs"), 1);
var import_path = __toESM(require("path"), 1);

// src/infrastructure/database/migrations.ts
var migrations = [
  {
    version: 1,
    name: "001_initial_schema",
    up: (db) => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS animals (
          id TEXT PRIMARY KEY,
          cow_number TEXT,
          tag1 TEXT,
          tag2 TEXT,
          sex TEXT NOT NULL,
          dob TEXT NOT NULL,
          breed TEXT NOT NULL,
          group_name TEXT NOT NULL,
          stage TEXT NOT NULL,
          repro_status TEXT NOT NULL,
          milk_status TEXT NOT NULL,
          status TEXT NOT NULL,
          purchase_date TEXT,
          purchase_price REAL,
          supplier TEXT,
          notes TEXT,
          photo_url TEXT,
          dam_id TEXT,
          sire_id TEXT,
          birth_weight REAL,
          weaning_date TEXT,
          sale_date TEXT,
          sale_price REAL,
          buyer TEXT,
          death_date TEXT,
          death_reason TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS groups_list (
          name TEXT PRIMARY KEY
        );

        CREATE TABLE IF NOT EXISTS milk_shifts (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL UNIQUE,
          start_time TEXT NOT NULL,
          end_time TEXT NOT NULL,
          active INTEGER NOT NULL DEFAULT 1,
          reminder_minutes INTEGER NOT NULL DEFAULT 30
        );

        CREATE TABLE IF NOT EXISTS milk_total_entries (
          id TEXT PRIMARY KEY,
          date TEXT NOT NULL,
          shift TEXT NOT NULL,
          total_litres REAL NOT NULL,
          fat_percent REAL,
          snf_percent REAL,
          mode TEXT NOT NULL,
          locked INTEGER NOT NULL DEFAULT 0,
          notes TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          UNIQUE(date, shift)
        );

        CREATE TABLE IF NOT EXISTS milk_individual_entries (
          id TEXT PRIMARY KEY,
          date TEXT NOT NULL,
          shift TEXT NOT NULL,
          animal_id TEXT NOT NULL,
          litres REAL NOT NULL,
          fat_percent REAL,
          snf_percent REAL,
          reason TEXT NOT NULL,
          notes TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          UNIQUE(date, shift, animal_id),
          FOREIGN KEY (animal_id) REFERENCES animals(id)
        );

        CREATE TABLE IF NOT EXISTS feed_types (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL UNIQUE,
          description TEXT,
          default_price_per_kg REAL
        );

        CREATE TABLE IF NOT EXISTS feed_transactions (
          id TEXT PRIMARY KEY,
          date TEXT NOT NULL,
          group_name TEXT NOT NULL,
          feed_type TEXT NOT NULL,
          maund REAL NOT NULL,
          kg REAL NOT NULL,
          price_per_kg REAL NOT NULL,
          total_cost REAL NOT NULL,
          supplier TEXT,
          notes TEXT,
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS inventory_items (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL UNIQUE,
          category TEXT NOT NULL,
          current_stock REAL NOT NULL,
          unit TEXT NOT NULL,
          min_stock_threshold REAL NOT NULL,
          avg_daily_consumption REAL,
          unit_cost REAL DEFAULT 0,
          total_value REAL DEFAULT 0,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS inventory_transactions (
          id TEXT PRIMARY KEY,
          item_id TEXT NOT NULL,
          item_name TEXT NOT NULL,
          date TEXT NOT NULL,
          type TEXT NOT NULL,
          quantity REAL NOT NULL,
          signed_quantity REAL NOT NULL,
          unit TEXT NOT NULL,
          unit_cost REAL NOT NULL,
          total_value REAL NOT NULL,
          reference TEXT,
          notes TEXT,
          created_at TEXT NOT NULL,
          FOREIGN KEY (item_id) REFERENCES inventory_items(id)
        );

        CREATE TABLE IF NOT EXISTS health_cases (
          id TEXT PRIMARY KEY,
          animal_id TEXT NOT NULL,
          date TEXT NOT NULL,
          problem TEXT NOT NULL,
          symptoms TEXT,
          diagnosis TEXT,
          medicine TEXT,
          dose TEXT,
          injection TEXT,
          provider TEXT,
          cost REAL,
          status TEXT NOT NULL,
          follow_up_date TEXT,
          recovery_date TEXT,
          notes TEXT,
          source TEXT NOT NULL DEFAULT 'MANUAL',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (animal_id) REFERENCES animals(id)
        );

        CREATE TABLE IF NOT EXISTS vaccination_records (
          id TEXT PRIMARY KEY,
          animal_id TEXT NOT NULL,
          vaccine_type TEXT NOT NULL,
          last_date TEXT NOT NULL,
          next_due_date TEXT NOT NULL,
          product TEXT,
          dose TEXT,
          provider TEXT,
          cost REAL,
          status TEXT NOT NULL,
          notes TEXT,
          created_at TEXT NOT NULL,
          FOREIGN KEY (animal_id) REFERENCES animals(id)
        );

        CREATE TABLE IF NOT EXISTS breeding_records (
          id TEXT PRIMARY KEY,
          animal_id TEXT NOT NULL,
          date TEXT NOT NULL,
          event TEXT NOT NULL,
          sire_breed_or_id TEXT,
          inseminator_name TEXT,
          expected_calving_date TEXT,
          recommended_dry_off_date TEXT,
          expected_next_heat_date TEXT,
          actual_calving_date TEXT,
          follow_up_date TEXT,
          status TEXT NOT NULL,
          notes TEXT,
          created_at TEXT NOT NULL,
          FOREIGN KEY (animal_id) REFERENCES animals(id)
        );

        CREATE TABLE IF NOT EXISTS growth_measurements (
          id TEXT PRIMARY KEY,
          animal_id TEXT NOT NULL,
          date TEXT NOT NULL,
          weight_kg REAL NOT NULL,
          age_days_at_weighing INTEGER NOT NULL,
          average_daily_gain REAL,
          notes TEXT,
          created_at TEXT NOT NULL,
          FOREIGN KEY (animal_id) REFERENCES animals(id)
        );

        CREATE TABLE IF NOT EXISTS customers (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL UNIQUE,
          company TEXT,
          phone TEXT,
          address TEXT,
          default_rate_per_l REAL NOT NULL,
          payment_terms_days INTEGER NOT NULL,
          notes TEXT,
          status TEXT NOT NULL,
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS delivery_invoices (
          id TEXT PRIMARY KEY,
          invoice_number TEXT NOT NULL UNIQUE,
          customer_id TEXT NOT NULL,
          customer_name TEXT NOT NULL,
          receiver_name TEXT,
          date TEXT NOT NULL,
          time TEXT NOT NULL,
          litres REAL NOT NULL,
          fat_percent REAL,
          snf_percent REAL,
          rate_per_l REAL NOT NULL,
          total_amount REAL NOT NULL,
          payment_terms TEXT NOT NULL,
          due_date TEXT NOT NULL,
          paid_amount REAL NOT NULL,
          remaining_balance REAL NOT NULL,
          status TEXT NOT NULL,
          notes TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (customer_id) REFERENCES customers(id)
        );

        CREATE TABLE IF NOT EXISTS payments (
          id TEXT PRIMARY KEY,
          invoice_id TEXT NOT NULL,
          customer_id TEXT NOT NULL,
          date TEXT NOT NULL,
          amount REAL NOT NULL,
          method TEXT NOT NULL,
          reference TEXT,
          notes TEXT,
          created_at TEXT NOT NULL,
          FOREIGN KEY (invoice_id) REFERENCES delivery_invoices(id),
          FOREIGN KEY (customer_id) REFERENCES customers(id)
        );

        CREATE TABLE IF NOT EXISTS workers (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          phone TEXT,
          role TEXT NOT NULL,
          joining_date TEXT NOT NULL,
          monthly_salary REAL NOT NULL,
          status TEXT NOT NULL,
          notes TEXT,
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS worker_transactions (
          id TEXT PRIMARY KEY,
          worker_id TEXT NOT NULL,
          worker_name TEXT NOT NULL,
          date TEXT NOT NULL,
          type TEXT NOT NULL,
          amount REAL NOT NULL,
          notes TEXT,
          created_at TEXT NOT NULL,
          FOREIGN KEY (worker_id) REFERENCES workers(id)
        );

        CREATE TABLE IF NOT EXISTS expenses (
          id TEXT PRIMARY KEY,
          date TEXT NOT NULL,
          category TEXT NOT NULL,
          amount REAL NOT NULL,
          vendor TEXT,
          payment_method TEXT NOT NULL,
          reference TEXT,
          notes TEXT,
          attachment_id TEXT,
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS farm_tasks (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          source_module TEXT NOT NULL,
          due_date TEXT NOT NULL,
          due_time TEXT NOT NULL,
          status TEXT NOT NULL,
          linked_record_id TEXT,
          auto_key TEXT,
          notes TEXT,
          completed_at TEXT,
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS farm_settings (
          id TEXT PRIMARY KEY,
          farm_name TEXT NOT NULL,
          farm_address TEXT NOT NULL,
          phone TEXT NOT NULL,
          email TEXT NOT NULL,
          logo_url TEXT,
          currency TEXT NOT NULL,
          date_format TEXT NOT NULL,
          time_format TEXT NOT NULL,
          weight_unit TEXT NOT NULL,
          milk_unit TEXT NOT NULL,
          feed_unit TEXT NOT NULL,
          timezone TEXT NOT NULL,
          default_payment_terms_days INTEGER NOT NULL,
          default_milk_shifts TEXT NOT NULL,
          reminder_minutes INTEGER NOT NULL,
          low_stock_horizon_days INTEGER NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS attachment_metadata (
          id TEXT PRIMARY KEY,
          entity_type TEXT NOT NULL,
          entity_id TEXT NOT NULL,
          file_name TEXT NOT NULL,
          mime_type TEXT NOT NULL,
          size_bytes INTEGER NOT NULL,
          local_path TEXT NOT NULL,
          checksum TEXT,
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS sync_devices (
          device_id TEXT PRIMARY KEY,
          custom_name TEXT NOT NULL,
          reported_name TEXT,
          status TEXT NOT NULL DEFAULT 'pending',
          requested_at TEXT NOT NULL,
          approved_at TEXT
        );
      `);
      const seedNow = (/* @__PURE__ */ new Date()).toISOString();
      db.run(
        `INSERT OR IGNORE INTO farm_settings (
          id, farm_name, farm_address, phone, email, currency, date_format, time_format,
          weight_unit, milk_unit, feed_unit, timezone, default_payment_terms_days,
          default_milk_shifts, reminder_minutes, low_stock_horizon_days, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          "DEFAULT_SETTINGS",
          "My Dairy Farm",
          "",
          "",
          "",
          "PKR",
          "YYYY-MM-DD",
          "24h",
          "KG",
          "Litres",
          "Maund",
          "UTC+5",
          7,
          JSON.stringify(["Morning", "Evening"]),
          30,
          4,
          seedNow
        ]
      );
      db.run(
        "INSERT OR IGNORE INTO milk_shifts (id, name, start_time, end_time, active, reminder_minutes) VALUES (?, ?, ?, ?, ?, ?)",
        ["SHIFT_MOR", "Morning", "06:00", "08:00", 1, 30]
      );
      db.run(
        "INSERT OR IGNORE INTO milk_shifts (id, name, start_time, end_time, active, reminder_minutes) VALUES (?, ?, ?, ?, ?, ?)",
        ["SHIFT_EVE", "Evening", "18:00", "20:30", 1, 30]
      );
    }
  },
  {
    version: 2,
    name: "002_performance_indexes",
    up: (db) => {
      db.exec(`
        -- High performance indexes for 100+ cows & 10,000+ records
        CREATE INDEX IF NOT EXISTS idx_animal_id ON animals(id);
        CREATE INDEX IF NOT EXISTS idx_animal_cownum ON animals(cow_number);
        CREATE INDEX IF NOT EXISTS idx_animal_tag1 ON animals(tag1);
        CREATE INDEX IF NOT EXISTS idx_animal_tag2 ON animals(tag2);
        CREATE INDEX IF NOT EXISTS idx_animal_sex_status ON animals(sex, status);
        CREATE INDEX IF NOT EXISTS idx_animal_group ON animals(group_name);
        CREATE INDEX IF NOT EXISTS idx_milk_tot_date ON milk_total_entries(date);
        CREATE INDEX IF NOT EXISTS idx_milk_tot_shift ON milk_total_entries(date, shift);
        CREATE INDEX IF NOT EXISTS idx_milk_ind_date_shift ON milk_individual_entries(date, shift);
        CREATE INDEX IF NOT EXISTS idx_milk_ind_animal ON milk_individual_entries(animal_id);
        CREATE INDEX IF NOT EXISTS idx_feed_date ON feed_transactions(date);
        CREATE INDEX IF NOT EXISTS idx_feed_group ON feed_transactions(group_name);
        CREATE INDEX IF NOT EXISTS idx_inv_tx_item ON inventory_transactions(item_id);
        CREATE INDEX IF NOT EXISTS idx_inv_tx_date ON inventory_transactions(date);
        CREATE INDEX IF NOT EXISTS idx_health_animal ON health_cases(animal_id);
        CREATE INDEX IF NOT EXISTS idx_health_status ON health_cases(status);
        CREATE INDEX IF NOT EXISTS idx_vaccine_animal ON vaccination_records(animal_id);
        CREATE INDEX IF NOT EXISTS idx_vaccine_due ON vaccination_records(next_due_date, status);
        CREATE INDEX IF NOT EXISTS idx_breeding_animal ON breeding_records(animal_id);
        CREATE INDEX IF NOT EXISTS idx_growth_animal ON growth_measurements(animal_id);
        CREATE INDEX IF NOT EXISTS idx_invoices_cust ON delivery_invoices(customer_id);
        CREATE INDEX IF NOT EXISTS idx_invoices_date ON delivery_invoices(date);
        CREATE INDEX IF NOT EXISTS idx_invoices_status ON delivery_invoices(status);
        CREATE INDEX IF NOT EXISTS idx_payments_inv ON payments(invoice_id);
        CREATE INDEX IF NOT EXISTS idx_payments_cust ON payments(customer_id);
        CREATE INDEX IF NOT EXISTS idx_worker_tx ON worker_transactions(worker_id);
        CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(date);
        CREATE INDEX IF NOT EXISTS idx_expenses_cat ON expenses(category);
        CREATE INDEX IF NOT EXISTS idx_tasks_due ON farm_tasks(due_date, status);
        CREATE INDEX IF NOT EXISTS idx_tasks_auto ON farm_tasks(auto_key);
        CREATE INDEX IF NOT EXISTS idx_attach_entity ON attachment_metadata(entity_type, entity_id);
      `);
    }
  },
  {
    version: 3,
    name: "003_milk_corrections_audit",
    up: (_db) => {
    }
  },
  {
    version: 4,
    name: "004_feed_cow_count",
    up: (db) => {
      try {
        db.exec(`ALTER TABLE feed_transactions ADD COLUMN cow_count INTEGER DEFAULT 0;`);
      } catch (err) {
        console.log("Column cow_count may already exist");
      }
    }
  },
  {
    version: 5,
    name: "005_inventory_weighted_cost",
    up: (db) => {
      try {
        db.exec(`ALTER TABLE inventory_items ADD COLUMN unit_cost REAL DEFAULT 0;`);
      } catch (err) {
        console.log("Column unit_cost may already exist");
      }
      try {
        db.exec(`ALTER TABLE inventory_items ADD COLUMN total_value REAL DEFAULT 0;`);
      } catch (err) {
        console.log("Column total_value may already exist");
      }
    }
  },
  {
    version: 6,
    name: "006_cleanup_waste_and_unique_tags",
    up: (db) => {
      db.exec(`
        DROP TABLE IF EXISTS animal_identifiers;
        DROP TABLE IF EXISTS status_history;
        DROP TABLE IF EXISTS audit_logs;
        DROP TABLE IF EXISTS milk_corrections_audit;
      `);
      try {
        db.exec(`
          CREATE UNIQUE INDEX IF NOT EXISTS idx_animals_unique_tag1
          ON animals(UPPER(tag1))
          WHERE tag1 IS NOT NULL AND TRIM(tag1) != '';
        `);
      } catch (err) {
        console.warn("Could not create unique tag1 index (existing duplicate tags may exist):", err);
      }
    }
  },
  {
    version: 7,
    name: "007_daily_grain_architecture",
    up: (db) => {
      db.exec(`
        -- One row per date: the single source of truth for daily milk totals
        CREATE TABLE IF NOT EXISTS milk_daily_totals (
          date              TEXT PRIMARY KEY,
          total_litres      REAL NOT NULL DEFAULT 0,
          morning_litres    REAL NOT NULL DEFAULT 0,
          evening_litres    REAL NOT NULL DEFAULT 0,
          other_litres      REAL NOT NULL DEFAULT 0,
          avg_fat_percent   REAL,
          avg_snf_percent   REAL,
          milking_cows      INTEGER NOT NULL DEFAULT 0,
          mode              TEXT NOT NULL DEFAULT 'total',
          notes             TEXT,
          updated_at        TEXT NOT NULL
        );

        -- One row per (date, animal_id): daily per-cow totals (all shifts summed)
        CREATE TABLE IF NOT EXISTS milk_individual_daily (
          date              TEXT NOT NULL,
          animal_id         TEXT NOT NULL,
          total_litres      REAL NOT NULL DEFAULT 0,
          morning_litres    REAL NOT NULL DEFAULT 0,
          evening_litres    REAL NOT NULL DEFAULT 0,
          other_litres      REAL NOT NULL DEFAULT 0,
          avg_fat_percent   REAL,
          avg_snf_percent   REAL,
          reason            TEXT,
          notes             TEXT,
          updated_at        TEXT NOT NULL,
          PRIMARY KEY (date, animal_id),
          FOREIGN KEY (animal_id) REFERENCES animals(id)
        );

        -- Lightweight admin audit log for revert purposes only
        CREATE TABLE IF NOT EXISTS daily_entry_audit (
          id            TEXT PRIMARY KEY,
          date          TEXT NOT NULL,
          module        TEXT NOT NULL,
          shift_label   TEXT,
          animal_id     TEXT,
          added_value   REAL,
          unit          TEXT,
          entered_by    TEXT NOT NULL DEFAULT 'Operator',
          entered_at    TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_daily_audit_date ON daily_entry_audit(date, module);
        CREATE INDEX IF NOT EXISTS idx_milk_daily_date ON milk_daily_totals(date);
        CREATE INDEX IF NOT EXISTS idx_milk_ind_daily ON milk_individual_daily(date);
        CREATE INDEX IF NOT EXISTS idx_milk_ind_daily_animal ON milk_individual_daily(animal_id);
      `);
      try {
        db.exec(`
          -- Aggregate milk_total_entries (shift rows) \u2192 milk_daily_totals (one row per day)
          INSERT OR IGNORE INTO milk_daily_totals
            (date, total_litres, morning_litres, evening_litres, other_litres,
             avg_fat_percent, avg_snf_percent, milking_cows, mode, updated_at)
          SELECT
            date,
            SUM(total_litres)                                       AS total_litres,
            SUM(CASE WHEN LOWER(shift)='morning' THEN total_litres ELSE 0 END) AS morning_litres,
            SUM(CASE WHEN LOWER(shift)='evening' THEN total_litres ELSE 0 END) AS evening_litres,
            SUM(CASE WHEN LOWER(shift) NOT IN ('morning','evening') THEN total_litres ELSE 0 END) AS other_litres,
            CASE WHEN SUM(total_litres)>0
              THEN SUM(COALESCE(fat_percent,0)*total_litres)/SUM(total_litres)
              ELSE NULL END                                         AS avg_fat_percent,
            CASE WHEN SUM(total_litres)>0
              THEN SUM(COALESCE(snf_percent,0)*total_litres)/SUM(total_litres)
              ELSE NULL END                                         AS avg_snf_percent,
            0                                                       AS milking_cows,
            MAX(mode)                                               AS mode,
            MAX(updated_at)                                         AS updated_at
          FROM milk_total_entries
          GROUP BY date;
        `);
      } catch (e) {
        console.warn("[Migration 007] milk_total_entries migration skipped (may not exist):", e);
      }
      try {
        db.exec(`
          -- Aggregate milk_individual_entries (shift rows) \u2192 milk_individual_daily (one row per day+animal)
          INSERT OR IGNORE INTO milk_individual_daily
            (date, animal_id, total_litres, morning_litres, evening_litres, other_litres,
             avg_fat_percent, avg_snf_percent, reason, updated_at)
          SELECT
            date,
            animal_id,
            SUM(litres)                                              AS total_litres,
            SUM(CASE WHEN LOWER(shift)='morning' THEN litres ELSE 0 END) AS morning_litres,
            SUM(CASE WHEN LOWER(shift)='evening' THEN litres ELSE 0 END) AS evening_litres,
            SUM(CASE WHEN LOWER(shift) NOT IN ('morning','evening') THEN litres ELSE 0 END) AS other_litres,
            CASE WHEN SUM(litres)>0
              THEN SUM(COALESCE(fat_percent,0)*litres)/SUM(litres)
              ELSE NULL END                                          AS avg_fat_percent,
            CASE WHEN SUM(litres)>0
              THEN SUM(COALESCE(snf_percent,0)*litres)/SUM(litres)
              ELSE NULL END                                          AS avg_snf_percent,
            MAX(reason)                                              AS reason,
            MAX(updated_at)                                          AS updated_at
          FROM milk_individual_entries
          GROUP BY date, animal_id;
        `);
      } catch (e) {
        console.warn("[Migration 007] milk_individual_entries migration skipped (may not exist):", e);
      }
      console.log("[Migration 007] Daily-grain architecture applied. Existing data migrated to daily tables.");
    }
  },
  {
    version: 8,
    name: "008_shift_breakdown_json",
    up: (db) => {
      try {
        db.exec("ALTER TABLE milk_daily_totals ADD COLUMN shift_breakdown TEXT;");
      } catch {
      }
      try {
        db.exec("ALTER TABLE milk_individual_daily ADD COLUMN shift_breakdown TEXT;");
      } catch {
      }
      console.log("[Migration 008] shift_breakdown JSON column added to daily milk tables.");
    }
  },
  {
    version: 9,
    name: "009_formulas_lr_animal_name",
    up: (db) => {
      const safeAlter = (sql) => {
        try {
          db.exec(sql);
        } catch {
        }
      };
      safeAlter("ALTER TABLE animals ADD COLUMN name TEXT;");
      safeAlter("ALTER TABLE animals ADD COLUMN origin TEXT;");
      safeAlter("ALTER TABLE farm_settings ADD COLUMN milk_formulas_json TEXT;");
      safeAlter("ALTER TABLE milk_daily_totals ADD COLUMN avg_lr REAL;");
      safeAlter("ALTER TABLE milk_daily_totals ADD COLUMN calculated_rate REAL;");
      safeAlter("ALTER TABLE milk_daily_totals ADD COLUMN calculated_amount REAL;");
      safeAlter("ALTER TABLE milk_individual_daily ADD COLUMN avg_lr REAL;");
      safeAlter("ALTER TABLE milk_individual_daily ADD COLUMN calculated_rate REAL;");
      safeAlter("ALTER TABLE milk_individual_daily ADD COLUMN calculated_amount REAL;");
      safeAlter("ALTER TABLE milk_total_entries ADD COLUMN lr REAL;");
      safeAlter("ALTER TABLE milk_total_entries ADD COLUMN calculated_rate REAL;");
      safeAlter("ALTER TABLE milk_total_entries ADD COLUMN calculated_amount REAL;");
      safeAlter("ALTER TABLE milk_individual_entries ADD COLUMN lr REAL;");
      safeAlter("ALTER TABLE milk_individual_entries ADD COLUMN calculated_rate REAL;");
      safeAlter("ALTER TABLE milk_individual_entries ADD COLUMN calculated_amount REAL;");
      console.log("[Migration 009] Added animal name/origin, milk LR/rate/amount, and settings formula config.");
    }
  },
  {
    version: 10,
    name: "010_sync_system",
    up: (db) => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS sync_meta (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS sync_conflicts (
          id TEXT PRIMARY KEY,
          entity_type TEXT NOT NULL,
          entity_id TEXT NOT NULL,
          field_summary TEXT,
          local_value_json TEXT NOT NULL,
          remote_value_json TEXT NOT NULL,
          winner TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'pending',
          reminder_id TEXT,
          created_at TEXT NOT NULL,
          resolved_at TEXT
        );

        CREATE TABLE IF NOT EXISTS sync_logs (
          id TEXT PRIMARY KEY,
          peer_name TEXT,
          peer_url TEXT,
          direction TEXT NOT NULL,
          pushed_count INTEGER DEFAULT 0,
          pulled_count INTEGER DEFAULT 0,
          conflicts_count INTEGER DEFAULT 0,
          checksum TEXT,
          status TEXT NOT NULL,
          error_message TEXT,
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS sync_devices (
          device_id TEXT PRIMARY KEY,
          custom_name TEXT NOT NULL,
          reported_name TEXT,
          status TEXT NOT NULL DEFAULT 'pending',
          requested_at TEXT NOT NULL,
          approved_at TEXT
        );
      `);
      console.log("[Migration 010] Created sync_meta, sync_conflicts, and sync_logs tables.");
    }
  },
  {
    version: 11,
    name: "011_lactation_and_breeding_company",
    up: (db) => {
      try {
        db.exec("ALTER TABLE animals ADD COLUMN lactation_number INTEGER DEFAULT 1;");
      } catch {
      }
      try {
        db.exec("ALTER TABLE breeding_records ADD COLUMN company_name TEXT;");
      } catch {
      }
      console.log("[Migration 011] Added lactation_number to animals and company_name to breeding_records.");
    }
  },
  {
    version: 12,
    name: "012_milk_allocations_breeding_lifecycle_sync_deletions",
    up: (db) => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS milk_allocations (
          id TEXT PRIMARY KEY,
          date TEXT NOT NULL UNIQUE,
          calf_litres REAL NOT NULL DEFAULT 0,
          farm_use_litres REAL NOT NULL DEFAULT 0,
          notes TEXT,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS sync_deletions (
          id TEXT PRIMARY KEY,
          entity_type TEXT NOT NULL,
          entity_id TEXT NOT NULL,
          deleted_at TEXT NOT NULL
        );
      `);
      try {
        db.exec("ALTER TABLE breeding_records ADD COLUMN repeat_count INTEGER DEFAULT 0;");
      } catch {
      }
      try {
        db.exec("ALTER TABLE breeding_records ADD COLUMN expected_check_date TEXT;");
      } catch {
      }
      console.log("[Migration 012] Added milk_allocations, sync_deletions, repeat_count & expected_check_date.");
    }
  },
  {
    version: 13,
    name: "013_animal_semen_name",
    up: (db) => {
      try {
        db.exec("ALTER TABLE animals ADD COLUMN semen_name TEXT;");
      } catch {
      }
      console.log("[Migration 013] Added semen_name to animals.");
    }
  },
  {
    version: 14,
    name: "014_sync_reliability_updated_at",
    up: (db) => {
      const tables = [
        "feed_transactions",
        "expenses",
        "vaccinations",
        "breeding_records",
        "growth_measurements",
        "customers",
        "invoices",
        "payments",
        "workers",
        "worker_transactions",
        "farm_tasks"
      ];
      for (const tbl of tables) {
        try {
          db.exec(`ALTER TABLE ${tbl} ADD COLUMN updated_at TEXT;`);
        } catch {
        }
        try {
          db.exec(`UPDATE ${tbl} SET updated_at = COALESCE(updated_at, created_at, datetime('now')) WHERE updated_at IS NULL;`);
        } catch {
        }
      }
      console.log("[Migration 014] Added updated_at sync cursors across all operational tables.");
    }
  }
];
var MigrationRunner = class {
  static runMigrations(db) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );
    `);
    const appliedRows = db.all("SELECT version FROM schema_migrations ORDER BY version ASC");
    const appliedVersions = new Set(appliedRows.map((r) => r.version));
    for (const m of migrations) {
      if (!appliedVersions.has(m.version)) {
        console.log(`Applying migration ${m.version}: ${m.name}`);
        m.up(db);
        db.run("INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)", [
          m.version,
          m.name,
          (/* @__PURE__ */ new Date()).toISOString()
        ]);
        console.log(`\u2713 Migration ${m.version} applied.`);
      }
    }
  }
};

// src/infrastructure/database/sqliteDb.ts
var lastLocalDbMutationAt = Date.now();
function getLastLocalDbMutationAt() {
  return lastLocalDbMutationAt;
}
var SQLiteDatabase = class {
  constructor(filePath) {
    this.db = null;
    this.isBatch = false;
    this.saveTimer = null;
    this.dbPath = filePath || import_path.default.resolve(process.cwd(), "dairy_farm.sqlite");
    if (typeof process !== "undefined" && process.on) {
      process.on("beforeExit", () => {
        if (this.saveTimer) {
          clearTimeout(this.saveTimer);
          this.saveTimer = null;
          this.save();
        }
      });
    }
  }
  beginBatch() {
    this.isBatch = true;
  }
  endBatch() {
    this.isBatch = false;
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    this.save();
  }
  scheduleSave() {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.save();
    }, 150);
  }
  async init() {
    const SQL = await (0, import_sql.default)({
      locateFile: (file) => {
        if (typeof window !== "undefined") {
          return `/${file}`;
        }
        return import_path.default.join(process.cwd(), "node_modules", "sql.js", "dist", file);
      }
    });
    if (import_fs.default.existsSync(this.dbPath)) {
      try {
        const filebuffer = import_fs.default.readFileSync(this.dbPath);
        this.db = new SQL.Database(filebuffer);
      } catch (err) {
        console.warn("Could not read existing SQLite file, creating fresh database:", err);
        this.db = new SQL.Database();
      }
    } else {
      this.db = new SQL.Database();
    }
    this.db.run("PRAGMA foreign_keys = ON;");
    this.runMigrations();
    this.save();
  }
  getDb() {
    if (!this.db) {
      throw new Error("Database not initialized. Call init() first.");
    }
    return this.db;
  }
  save() {
    if (!this.db) return;
    try {
      const data = this.db.export();
      const buffer = Buffer.from(data);
      import_fs.default.writeFileSync(this.dbPath, buffer);
    } catch (err) {
      console.error("Failed to save SQLite file to disk:", err);
    }
  }
  sanitizeParams(params) {
    return params.map((p) => {
      if (p === void 0 || typeof p === "number" && Number.isNaN(p)) return null;
      if (typeof p === "boolean") return p ? 1 : 0;
      if (p !== null && typeof p === "object" && !(p instanceof Uint8Array)) {
        return JSON.stringify(p);
      }
      return p;
    });
  }
  run(sql, params = []) {
    const db = this.getDb();
    db.run(sql, this.sanitizeParams(params));
    if (/^\s*(INSERT|UPDATE|DELETE|REPLACE)\b/i.test(sql) && !/\b(sync_logs|sync_meta|sync_devices)\b/i.test(sql)) {
      lastLocalDbMutationAt = Date.now();
    }
    if (!this.isBatch) {
      this.scheduleSave();
    }
  }
  all(sql, params = []) {
    const db = this.getDb();
    const stmt = db.prepare(sql);
    try {
      stmt.bind(this.sanitizeParams(params));
      const results = [];
      while (stmt.step()) {
        results.push(stmt.getAsObject());
      }
      return results;
    } finally {
      stmt.free();
    }
  }
  get(sql, params = []) {
    const results = this.all(sql, params);
    return results.length > 0 ? results[0] : null;
  }
  exec(sql) {
    const db = this.getDb();
    db.exec(sql);
    if (!this.isBatch) {
      this.save();
    }
  }
  transaction(fn) {
    const wasBatch = this.isBatch;
    this.isBatch = true;
    const db = this.getDb();
    db.exec("BEGIN TRANSACTION;");
    try {
      const res = fn();
      db.exec("COMMIT;");
      this.isBatch = wasBatch;
      if (!wasBatch) {
        this.save();
      }
      return res;
    } catch (e) {
      try {
        db.exec("ROLLBACK;");
      } catch {
      }
      this.isBatch = wasBatch;
      throw e;
    }
  }
  exportDatabase() {
    return this.getDb().export();
  }
  importDatabase(data) {
    const SQL = this.db?.constructor;
    if (SQL) {
      this.db = new SQL(data);
      this.save();
    }
  }
  runMigrations() {
    MigrationRunner.runMigrations(this);
    this.seedDefaultsIfEmpty();
  }
  seedDefaultsIfEmpty() {
    const db = this.getDb();
    const countSettings = this.get("SELECT count(*) as count FROM farm_settings");
    if (countSettings && countSettings.count > 0) {
      return;
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const groups = ["High", "Low", "Breeding Male", "Calves", "Fresh"];
    for (const g of groups) {
      db.run("INSERT OR IGNORE INTO groups_list (name) VALUES (?)", [g]);
    }
    db.run(
      "INSERT OR IGNORE INTO milk_shifts (id, name, start_time, end_time, active, reminder_minutes) VALUES (?, ?, ?, ?, ?, ?)",
      ["SHIFT_MORN", "Morning", "06:00", "08:30", 1, 30]
    );
    db.run(
      "INSERT OR IGNORE INTO milk_shifts (id, name, start_time, end_time, active, reminder_minutes) VALUES (?, ?, ?, ?, ?, ?)",
      ["SHIFT_AFT", "Afternoon", "13:00", "15:00", 1, 30]
    );
    db.run(
      "INSERT OR IGNORE INTO milk_shifts (id, name, start_time, end_time, active, reminder_minutes) VALUES (?, ?, ?, ?, ?, ?)",
      ["SHIFT_EVE", "Evening", "18:00", "20:30", 1, 30]
    );
    db.run(
      `INSERT OR IGNORE INTO farm_settings (
        id, farm_name, farm_address, phone, email, currency, date_format, time_format,
        weight_unit, milk_unit, feed_unit, timezone, default_payment_terms_days,
        default_milk_shifts, reminder_minutes, low_stock_horizon_days, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        "DEFAULT_SETTINGS",
        "My Dairy Farm",
        "",
        "",
        "",
        "PKR",
        "YYYY-MM-DD",
        "24h",
        "KG",
        "Litres",
        "Maund",
        "UTC+5",
        7,
        JSON.stringify(["Morning", "Afternoon", "Evening"]),
        30,
        4,
        now
      ]
    );
  }
};

// src/infrastructure/database/repositories.ts
function recordSyncDeletion(db, entityType, entityId) {
  try {
    db.run(
      "INSERT OR REPLACE INTO sync_deletions (id, entity_type, entity_id, deleted_at) VALUES (?, ?, ?, ?)",
      [`${entityType}:${entityId}`, entityType, entityId, (/* @__PURE__ */ new Date()).toISOString()]
    );
  } catch {
  }
}
function mapAnimalRow(r) {
  return {
    id: r.id,
    name: r.name ?? void 0,
    cowNumber: r.cow_number,
    tag1: r.tag1,
    tag2: r.tag2,
    origin: r.origin ?? (r.purchase_price || r.purchase_date || r.supplier ? "Purchased" : "Farm Born"),
    sex: r.sex,
    dob: r.dob,
    breed: r.breed,
    group: r.group_name,
    stage: r.stage,
    reproStatus: r.repro_status,
    milkStatus: r.milk_status,
    status: r.status,
    lactationNumber: r.lactation_number != null ? Number(r.lactation_number) : void 0,
    purchaseDate: r.purchase_date,
    purchasePrice: r.purchase_price,
    supplier: r.supplier,
    notes: r.notes,
    photoUrl: r.photo_url,
    damId: r.dam_id,
    sireId: r.sire_id,
    semenName: r.semen_name ?? void 0,
    birthWeight: r.birth_weight,
    weaningDate: r.weaning_date,
    saleDate: r.sale_date,
    salePrice: r.sale_price,
    buyer: r.buyer,
    deathDate: r.death_date,
    deathReason: r.death_reason,
    createdAt: r.created_at,
    updatedAt: r.updated_at
  };
}
var SQLiteAnimalRepository = class {
  constructor(db) {
    this.db = db;
  }
  async findById(id) {
    const row = this.db.get("SELECT * FROM animals WHERE id = ?", [id]);
    return row ? mapAnimalRow(row) : null;
  }
  async findByIdentifier(identifier) {
    const clean = (identifier || "").trim();
    if (!clean) return null;
    const row = this.db.get(
      `SELECT * FROM animals
       WHERE UPPER(id) = UPPER(?) OR UPPER(tag1) = UPPER(?) OR UPPER(cow_number) = UPPER(?) OR UPPER(tag2) = UPPER(?)
       LIMIT 1`,
      [clean, clean, clean, clean]
    );
    return row ? mapAnimalRow(row) : null;
  }
  async listAll(filters) {
    let sql = "SELECT * FROM animals WHERE 1=1";
    const params = [];
    if (filters?.sex) {
      sql += " AND sex = ?";
      params.push(filters.sex);
    }
    if (filters?.status) {
      sql += " AND status = ?";
      params.push(filters.status);
    }
    if (filters?.group) {
      sql += " AND group_name = ?";
      params.push(filters.group);
    }
    sql += " ORDER BY id ASC";
    const rows = this.db.all(sql, params);
    return rows.map(mapAnimalRow);
  }
  assertUniqueTag(id, tag1, cowNumber, excludeId) {
    const candidates = [id, tag1, cowNumber].map((v) => (v || "").trim()).filter(Boolean);
    for (const tag of candidates) {
      const sql = excludeId ? `SELECT id, tag1 FROM animals
           WHERE UPPER(id) != UPPER(?)
             AND (UPPER(id) = UPPER(?) OR UPPER(tag1) = UPPER(?) OR UPPER(cow_number) = UPPER(?))
           LIMIT 1` : `SELECT id, tag1 FROM animals
           WHERE UPPER(id) = UPPER(?) OR UPPER(tag1) = UPPER(?) OR UPPER(cow_number) = UPPER(?)
           LIMIT 1`;
      const params = excludeId ? [excludeId, tag, tag, tag] : [tag, tag, tag];
      const dup = this.db.get(sql, params);
      if (dup) {
        throw new Error(`Duplicate tag number "${tag}" is already assigned to animal "${dup.id}".`);
      }
    }
  }
  async create(a) {
    this.assertUniqueTag(a.id, a.tag1, a.cowNumber);
    const createdAt = a.createdAt || (/* @__PURE__ */ new Date()).toISOString();
    const updatedAt = a.updatedAt || (/* @__PURE__ */ new Date()).toISOString();
    const status = a.status || "Active";
    if (a.group && a.group.trim()) {
      this.db.run("INSERT OR IGNORE INTO groups_list (name) VALUES (?)", [a.group.trim()]);
    }
    this.db.run(
      `INSERT INTO animals (
        id, name, cow_number, tag1, tag2, origin, sex, dob, breed, group_name, stage, repro_status,
        milk_status, status, lactation_number, purchase_date, purchase_price, supplier, notes, photo_url,
        dam_id, sire_id, semen_name, birth_weight, weaning_date, sale_date, sale_price, buyer,
        death_date, death_reason, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        a.id,
        a.name ?? null,
        a.cowNumber,
        a.tag1,
        a.tag2,
        a.origin ?? (a.purchasePrice || a.purchaseDate || a.supplier ? "Purchased" : "Farm Born"),
        a.sex,
        a.dob,
        a.breed,
        a.group,
        a.stage,
        a.reproStatus,
        a.milkStatus,
        status,
        a.lactationNumber ?? (a.sex === "Female" ? a.stage === "Calf" || a.stage === "Heifer" ? 0 : 1 : 0),
        a.purchaseDate,
        a.purchasePrice,
        a.supplier,
        a.notes,
        a.photoUrl,
        a.damId,
        a.sireId,
        a.semenName ?? null,
        a.birthWeight,
        a.weaningDate,
        a.saleDate,
        a.salePrice,
        a.buyer,
        a.deathDate,
        a.deathReason,
        createdAt,
        updatedAt
      ]
    );
    return { ...a, status, createdAt, updatedAt };
  }
  async update(a) {
    this.assertUniqueTag(a.id, a.tag1, a.cowNumber, a.id);
    this.db.run(
      `UPDATE animals SET
        name = ?, cow_number = ?, tag1 = ?, tag2 = ?, origin = ?, sex = ?, dob = ?, breed = ?, group_name = ?,
        stage = ?, repro_status = ?, milk_status = ?, status = ?, lactation_number = ?, purchase_date = ?,
        purchase_price = ?, supplier = ?, notes = ?, photo_url = ?, dam_id = ?, sire_id = ?, semen_name = ?,
        birth_weight = ?, weaning_date = ?, sale_date = ?, sale_price = ?, buyer = ?,
        death_date = ?, death_reason = ?, updated_at = ?
       WHERE id = ?`,
      [
        a.name ?? null,
        a.cowNumber,
        a.tag1,
        a.tag2,
        a.origin ?? null,
        a.sex,
        a.dob,
        a.breed,
        a.group,
        a.stage,
        a.reproStatus,
        a.milkStatus,
        a.status,
        a.lactationNumber ?? null,
        a.purchaseDate,
        a.purchasePrice,
        a.supplier,
        a.notes,
        a.photoUrl,
        a.damId,
        a.sireId,
        a.semenName ?? null,
        a.birthWeight,
        a.weaningDate,
        a.saleDate,
        a.salePrice,
        a.buyer,
        a.deathDate,
        a.deathReason,
        a.updatedAt,
        a.id
      ]
    );
    return a;
  }
  async addStatusHistory(_h) {
  }
  async getStatusHistory(_animalId) {
    return [];
  }
  async addIdentifier(_i) {
  }
  async getIdentifiers(animalId) {
    const row = this.db.get("SELECT id, tag1, tag2, cow_number FROM animals WHERE id = ?", [animalId]);
    if (!row) return [];
    const list = [{ id: `${row.id}_PRIMARY`, animalId: row.id, type: "COW_NUMBER", value: row.id }];
    if (row.tag1) list.push({ id: `${row.id}_TAG1`, animalId: row.id, type: "TAG_1", value: row.tag1 });
    if (row.tag2) list.push({ id: `${row.id}_TAG2`, animalId: row.id, type: "TAG_2", value: row.tag2 });
    return list;
  }
  async purgeAnimalCompletely(id) {
    const runPurge = () => {
      const childDeletes = [
        ["DELETE FROM milk_individual_daily WHERE animal_id = ?", [id]],
        ["DELETE FROM daily_entry_audit WHERE animal_id = ?", [id]],
        ["DELETE FROM health_cases WHERE animal_id = ?", [id]],
        ["DELETE FROM vaccination_records WHERE animal_id = ?", [id]],
        ["DELETE FROM breeding_records WHERE animal_id = ?", [id]],
        ["DELETE FROM growth_measurements WHERE animal_id = ?", [id]],
        ["DELETE FROM farm_tasks WHERE linked_record_id = ?", [id]],
        ["DELETE FROM attachment_metadata WHERE entity_id = ?", [id]]
      ];
      for (const [sql, params] of childDeletes) {
        try {
          this.db.run(sql, params);
        } catch {
        }
      }
      try {
        this.db.run("DELETE FROM milk_individual_entries WHERE animal_id = ?", [id]);
      } catch {
      }
      this.db.run("UPDATE animals SET dam_id = NULL WHERE dam_id = ?", [id]);
      this.db.run("UPDATE animals SET sire_id = NULL WHERE sire_id = ?", [id]);
      this.db.run("DELETE FROM animals WHERE id = ?", [id]);
      recordSyncDeletion(this.db, "animal", id);
    };
    try {
      this.db.transaction(runPurge);
    } catch (err) {
      if (/within a transaction/i.test(String(err?.message || err))) {
        runPurge();
      } else {
        throw err;
      }
    }
  }
  async deleteStatusHistory(id) {
    this.db.run("DELETE FROM status_history WHERE id = ?", [id]);
    recordSyncDeletion(this.db, "statusHistory", id);
  }
};
var SQLiteMilkRepository = class {
  constructor(db) {
    this.db = db;
  }
  // ─── DAILY-GRAIN PRIMARY API ─────────────────────────────────────────────
  async findDailyTotal(date) {
    const row = this.db.get("SELECT * FROM milk_daily_totals WHERE date = ?", [date]);
    if (!row) return null;
    return this._mapDailyTotalRow(row);
  }
  async listDailyTotals(fromDate, toDate) {
    let sql = "SELECT * FROM milk_daily_totals WHERE 1=1";
    const params = [];
    if (fromDate) {
      sql += " AND date >= ?";
      params.push(fromDate);
    }
    if (toDate) {
      sql += " AND date <= ?";
      params.push(toDate);
    }
    sql += " ORDER BY date DESC";
    const rows = this.db.all(sql, params);
    return rows.map((r) => this._mapDailyTotalRow(r));
  }
  async upsertDailyTotal(daily) {
    const updatedAt = daily.updatedAt || (/* @__PURE__ */ new Date()).toISOString();
    const breakdownJson = daily.shiftBreakdown ? JSON.stringify(daily.shiftBreakdown) : null;
    this.db.run(
      `INSERT INTO milk_daily_totals
         (date, total_litres, morning_litres, evening_litres, other_litres, shift_breakdown,
          avg_fat_percent, avg_lr, avg_snf_percent, calculated_rate, calculated_amount, milking_cows, mode, notes, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(date) DO UPDATE SET
         total_litres      = excluded.total_litres,
         morning_litres    = excluded.morning_litres,
         evening_litres    = excluded.evening_litres,
         other_litres      = excluded.other_litres,
         shift_breakdown   = excluded.shift_breakdown,
         avg_fat_percent   = excluded.avg_fat_percent,
         avg_lr            = excluded.avg_lr,
         avg_snf_percent   = excluded.avg_snf_percent,
         calculated_rate   = excluded.calculated_rate,
         calculated_amount = excluded.calculated_amount,
         milking_cows      = excluded.milking_cows,
         mode              = excluded.mode,
         notes             = excluded.notes,
         updated_at        = excluded.updated_at`,
      [
        daily.date,
        daily.totalLitres,
        daily.morningLitres,
        daily.eveningLitres,
        daily.otherLitres,
        breakdownJson,
        daily.avgFatPercent ?? null,
        daily.avgLr ?? null,
        daily.avgSnfPercent ?? null,
        daily.calculatedRate ?? null,
        daily.calculatedAmount ?? null,
        daily.milkingCows,
        daily.mode,
        daily.notes ?? null,
        updatedAt
      ]
    );
    return { ...daily, updatedAt };
  }
  async listIndividualDaily(date, animalId) {
    let sql = "SELECT * FROM milk_individual_daily WHERE 1=1";
    const params = [];
    if (date) {
      sql += " AND date = ?";
      params.push(date);
    }
    if (animalId) {
      sql += " AND animal_id = ?";
      params.push(animalId);
    }
    sql += " ORDER BY date DESC, total_litres DESC";
    const rows = this.db.all(sql, params);
    return rows.map((r) => this._mapIndividualDailyRow(r));
  }
  async upsertIndividualDailyBatch(date, entries) {
    for (const e of entries) {
      const updatedAt = e.updatedAt || (/* @__PURE__ */ new Date()).toISOString();
      const breakdownJson = e.shiftBreakdown ? JSON.stringify(e.shiftBreakdown) : null;
      this.db.run(
        `INSERT INTO milk_individual_daily
           (date, animal_id, total_litres, morning_litres, evening_litres, other_litres, shift_breakdown,
            avg_fat_percent, avg_lr, avg_snf_percent, calculated_rate, calculated_amount, reason, notes, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(date, animal_id) DO UPDATE SET
           total_litres      = excluded.total_litres,
           morning_litres    = excluded.morning_litres,
           evening_litres    = excluded.evening_litres,
           other_litres      = excluded.other_litres,
           shift_breakdown   = excluded.shift_breakdown,
           avg_fat_percent   = excluded.avg_fat_percent,
           avg_lr            = excluded.avg_lr,
           avg_snf_percent   = excluded.avg_snf_percent,
           calculated_rate   = excluded.calculated_rate,
           calculated_amount = excluded.calculated_amount,
           reason            = excluded.reason,
           notes             = excluded.notes,
           updated_at        = excluded.updated_at`,
        [
          date,
          e.animalId,
          e.totalLitres,
          e.morningLitres,
          e.eveningLitres,
          e.otherLitres,
          breakdownJson,
          e.avgFatPercent ?? null,
          e.avgLr ?? null,
          e.avgSnfPercent ?? null,
          e.calculatedRate ?? null,
          e.calculatedAmount ?? null,
          e.reason ?? null,
          e.notes ?? null,
          updatedAt
        ]
      );
    }
  }
  async listAnimalDailyHistory(animalId, limit = 30) {
    const rows = this.db.all(
      "SELECT * FROM milk_individual_daily WHERE animal_id = ? ORDER BY date DESC LIMIT ?",
      [animalId, limit]
    );
    return rows.map((r) => this._mapIndividualDailyRow(r));
  }
  async logDailyAudit(entry) {
    this.db.run(
      `INSERT INTO daily_entry_audit (id, date, module, shift_label, animal_id, added_value, unit, entered_by, entered_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entry.id,
        entry.date,
        entry.module,
        entry.shiftLabel ?? null,
        entry.animalId ?? null,
        entry.addedValue,
        entry.unit,
        entry.enteredBy,
        entry.enteredAt
      ]
    );
  }
  async listDailyAudit(date, module2) {
    let sql = "SELECT * FROM daily_entry_audit WHERE 1=1";
    const params = [];
    if (date) {
      sql += " AND date = ?";
      params.push(date);
    }
    if (module2) {
      sql += " AND module = ?";
      params.push(module2);
    }
    sql += " ORDER BY entered_at DESC";
    const rows = this.db.all(sql, params);
    return rows.map((r) => ({
      id: r.id,
      date: r.date,
      module: r.module,
      shiftLabel: r.shift_label,
      animalId: r.animal_id,
      addedValue: r.added_value,
      unit: r.unit,
      enteredBy: r.entered_by,
      enteredAt: r.entered_at
    }));
  }
  // ─── Helper mappers ──────────────────────────────────────────────────────
  _parseBreakdown(raw) {
    if (!raw) return void 0;
    try {
      const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
      return parsed && typeof parsed === "object" ? parsed : void 0;
    } catch {
      return void 0;
    }
  }
  _mapDailyTotalRow(r) {
    return {
      date: r.date,
      totalLitres: r.total_litres,
      morningLitres: r.morning_litres,
      eveningLitres: r.evening_litres,
      otherLitres: r.other_litres,
      shiftBreakdown: this._parseBreakdown(r.shift_breakdown),
      avgFatPercent: r.avg_fat_percent ?? void 0,
      avgLr: r.avg_lr ?? void 0,
      avgSnfPercent: r.avg_snf_percent ?? void 0,
      calculatedRate: r.calculated_rate ?? void 0,
      calculatedAmount: r.calculated_amount ?? void 0,
      milkingCows: r.milking_cows ?? 0,
      mode: r.mode ?? "total",
      notes: r.notes ?? void 0,
      updatedAt: r.updated_at
    };
  }
  _mapIndividualDailyRow(r) {
    return {
      date: r.date,
      animalId: r.animal_id,
      totalLitres: r.total_litres,
      morningLitres: r.morning_litres,
      eveningLitres: r.evening_litres,
      otherLitres: r.other_litres,
      shiftBreakdown: this._parseBreakdown(r.shift_breakdown),
      avgFatPercent: r.avg_fat_percent ?? void 0,
      avgLr: r.avg_lr ?? void 0,
      avgSnfPercent: r.avg_snf_percent ?? void 0,
      calculatedRate: r.calculated_rate ?? void 0,
      calculatedAmount: r.calculated_amount ?? void 0,
      reason: r.reason ?? void 0,
      notes: r.notes ?? void 0,
      updatedAt: r.updated_at
    };
  }
  // ─── LEGACY SHIFT API (kept for backward compat + existing individual modal) ─
  async findTotalEntry(date, shift) {
    const row = this.db.get("SELECT * FROM milk_total_entries WHERE date = ? AND shift = ?", [date, shift]);
    if (!row) return null;
    return {
      id: row.id,
      date: row.date,
      shift: row.shift,
      totalLitres: row.total_litres,
      fatPercent: row.fat_percent,
      snfPercent: row.snf_percent,
      mode: row.mode,
      locked: Boolean(row.locked),
      notes: row.notes,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }
  async listTotalEntries(fromDate, toDate) {
    let sql = "SELECT * FROM milk_total_entries WHERE 1=1";
    const params = [];
    if (fromDate) {
      sql += " AND date >= ?";
      params.push(fromDate);
    }
    if (toDate) {
      sql += " AND date <= ?";
      params.push(toDate);
    }
    sql += " ORDER BY date DESC, shift DESC";
    const rows = this.db.all(sql, params);
    return rows.map((r) => ({
      id: r.id,
      date: r.date,
      shift: r.shift,
      totalLitres: r.total_litres,
      fatPercent: r.fat_percent,
      snfPercent: r.snf_percent,
      mode: r.mode,
      locked: Boolean(r.locked),
      notes: r.notes,
      createdAt: r.created_at,
      updatedAt: r.updated_at
    }));
  }
  async saveTotalEntry(entry) {
    const createdAt = entry.createdAt || `${entry.date}T08:00:00.000Z`;
    const updatedAt = entry.updatedAt || createdAt;
    this.db.run(
      `INSERT OR REPLACE INTO milk_total_entries (
        id, date, shift, total_litres, fat_percent, snf_percent, mode, locked, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entry.id,
        entry.date,
        entry.shift,
        entry.totalLitres,
        entry.fatPercent,
        entry.snfPercent,
        entry.mode,
        entry.locked ? 1 : 0,
        entry.notes,
        createdAt,
        updatedAt
      ]
    );
    return { ...entry, createdAt, updatedAt };
  }
  async listIndividualEntries(date, shift) {
    let sql = "SELECT * FROM milk_individual_entries";
    const params = [];
    if (date && shift) {
      sql += " WHERE date = ? AND shift = ?";
      params.push(date, shift);
    } else if (date) {
      sql += " WHERE date = ?";
      params.push(date);
    }
    sql += " ORDER BY date DESC, shift DESC, animal_id ASC";
    const rows = this.db.all(sql, params);
    return rows.map((r) => ({
      id: r.id,
      date: r.date,
      shift: r.shift,
      animalId: r.animal_id,
      litres: r.litres,
      fatPercent: r.fat_percent,
      snfPercent: r.snf_percent,
      reason: r.reason,
      notes: r.notes,
      createdAt: r.created_at,
      updatedAt: r.updated_at
    }));
  }
  async saveIndividualEntries(date, shift, entries) {
    this.db.run("DELETE FROM milk_individual_entries WHERE date = ? AND shift = ?", [date, shift]);
    for (const e of entries) {
      const createdAt = e.createdAt || `${e.date || date}T08:00:00.000Z`;
      const updatedAt = e.updatedAt || createdAt;
      this.db.run(
        `INSERT OR REPLACE INTO milk_individual_entries (
          id, date, shift, animal_id, litres, fat_percent, snf_percent, reason, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          e.id,
          e.date,
          e.shift,
          e.animalId,
          e.litres,
          e.fatPercent,
          e.snfPercent,
          e.reason,
          e.notes,
          createdAt,
          updatedAt
        ]
      );
    }
  }
  async listAnimalMilkHistory(animalId, limit = 30) {
    const rows = this.db.all(
      "SELECT * FROM milk_individual_entries WHERE animal_id = ? ORDER BY date DESC, shift DESC LIMIT ?",
      [animalId, limit]
    );
    return rows.map((r) => ({
      id: r.id,
      date: r.date,
      shift: r.shift,
      animalId: r.animal_id,
      litres: r.litres,
      fatPercent: r.fat_percent,
      snfPercent: r.snf_percent,
      reason: r.reason,
      notes: r.notes,
      createdAt: r.created_at,
      updatedAt: r.updated_at
    }));
  }
  async getShifts() {
    const rows = this.db.all("SELECT * FROM milk_shifts ORDER BY start_time ASC");
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      startTime: r.start_time,
      endTime: r.end_time,
      active: Boolean(r.active),
      reminderMinutes: r.reminder_minutes
    }));
  }
  async saveShift(shift) {
    const shiftWithId = {
      ...shift,
      id: shift.id || `SHIFT_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      active: shift.active !== void 0 ? shift.active : true,
      reminderMinutes: shift.reminderMinutes !== void 0 ? shift.reminderMinutes : 30
    };
    this.db.run(
      `INSERT OR REPLACE INTO milk_shifts (id, name, start_time, end_time, active, reminder_minutes)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [shiftWithId.id, shiftWithId.name, shiftWithId.startTime, shiftWithId.endTime, shiftWithId.active ? 1 : 0, shiftWithId.reminderMinutes]
    );
    return shiftWithId;
  }
  async deleteShift(id) {
    this.db.run("DELETE FROM milk_shifts WHERE id = ?", [id]);
    return true;
  }
  async recordCorrection(_record) {
  }
  async listCorrections(_date, _shift) {
    return [];
  }
  async deleteDailyTotal(date) {
    this.db.transaction(() => {
      this.db.run("DELETE FROM milk_individual_daily WHERE date = ?", [date]);
      this.db.run("DELETE FROM milk_individual_entries WHERE date = ?", [date]);
      this.db.run("DELETE FROM milk_total_entries WHERE date = ?", [date]);
      this.db.run("DELETE FROM milk_daily_totals WHERE date = ?", [date]);
      this.db.run("DELETE FROM daily_entry_audit WHERE date = ? AND module = ?", [date, "MILK"]);
      recordSyncDeletion(this.db, "milkDailyTotal", date);
    });
  }
  async deleteIndividualDaily(date, animalId) {
    this.db.transaction(() => {
      this.db.run("DELETE FROM milk_individual_daily WHERE date = ? AND animal_id = ?", [date, animalId]);
      this.db.run("DELETE FROM milk_individual_entries WHERE date = ? AND animal_id = ?", [date, animalId]);
      recordSyncDeletion(this.db, "milkIndividualDaily", `${date}__${animalId}`);
      const remaining = this.db.all("SELECT * FROM milk_individual_daily WHERE date = ?", [date]);
      if (remaining.length === 0) {
        this.db.run("DELETE FROM milk_daily_totals WHERE date = ?", [date]);
        recordSyncDeletion(this.db, "milkDailyTotal", date);
      } else {
        let morning = 0;
        let evening = 0;
        let other = 0;
        const map = {};
        for (const r of remaining) {
          morning += Number(r.morning_litres || 0);
          evening += Number(r.evening_litres || 0);
          other += Number(r.other_litres || 0);
          if (r.shift_breakdown) {
            try {
              const parsed = JSON.parse(r.shift_breakdown);
              for (const [k, v] of Object.entries(parsed)) {
                map[k] = Math.round(((map[k] || 0) + Number(v || 0)) * 100) / 100;
              }
            } catch {
            }
          }
        }
        const total = Math.round((morning + evening + other) * 100) / 100;
        this.db.run(
          `UPDATE milk_daily_totals
           SET total_litres = ?, morning_litres = ?, evening_litres = ?, other_litres = ?, shift_breakdown = ?, milking_cows = ?, updated_at = ?
           WHERE date = ?`,
          [total, morning, evening, other, Object.keys(map).length > 0 ? JSON.stringify(map) : null, remaining.length, (/* @__PURE__ */ new Date()).toISOString(), date]
        );
      }
    });
  }
  async saveAllocation(a) {
    const id = a.id || `ALLOC_${a.date}`;
    const updatedAt = a.updatedAt || (/* @__PURE__ */ new Date()).toISOString();
    this.db.run(
      `INSERT OR REPLACE INTO milk_allocations (id, date, calf_litres, farm_use_litres, notes, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, a.date, Number(a.calfLitres || 0), Number(a.farmUseLitres || 0), a.notes || null, updatedAt]
    );
    return { ...a, id, calfLitres: Number(a.calfLitres || 0), farmUseLitres: Number(a.farmUseLitres || 0), updatedAt };
  }
  async listAllocations(fromDate, toDate) {
    let sql = "SELECT * FROM milk_allocations WHERE 1=1";
    const params = [];
    if (fromDate) {
      sql += " AND date >= ?";
      params.push(fromDate);
    }
    if (toDate) {
      sql += " AND date <= ?";
      params.push(toDate);
    }
    sql += " ORDER BY date DESC";
    try {
      const rows = this.db.all(sql, params);
      return rows.map((r) => ({
        id: r.id,
        date: r.date,
        calfLitres: Number(r.calf_litres || 0),
        farmUseLitres: Number(r.farm_use_litres || 0),
        notes: r.notes || void 0,
        updatedAt: r.updated_at
      }));
    } catch {
      return [];
    }
  }
  async deleteAllocation(date) {
    this.db.run("DELETE FROM milk_allocations WHERE date = ?", [date]);
    recordSyncDeletion(this.db, "milkAllocation", date);
  }
};
var SQLiteFeedRepository = class {
  constructor(db) {
    this.db = db;
  }
  async listTransactions(fromDate, toDate, group) {
    let sql = "SELECT * FROM feed_transactions WHERE 1=1";
    const params = [];
    if (fromDate) {
      sql += " AND date >= ?";
      params.push(fromDate);
    }
    if (toDate) {
      sql += " AND date <= ?";
      params.push(toDate);
    }
    if (group) {
      sql += " AND group_name = ?";
      params.push(group);
    }
    sql += " ORDER BY date DESC";
    const rows = this.db.all(sql, params);
    return rows.map((r) => ({
      id: r.id,
      date: r.date,
      group: r.group_name,
      feedType: r.feed_type,
      maund: r.maund,
      kg: r.kg,
      pricePerKg: r.price_per_kg,
      totalCost: r.total_cost,
      supplier: r.supplier,
      notes: r.notes,
      cowCount: r.cow_count,
      createdAt: r.created_at,
      updatedAt: r.updated_at || r.created_at
    }));
  }
  async findTransactionById(id) {
    const r = this.db.get("SELECT * FROM feed_transactions WHERE id = ?", [id]);
    if (!r) return null;
    return {
      id: r.id,
      date: r.date,
      group: r.group_name,
      feedType: r.feed_type,
      maund: r.maund,
      kg: r.kg,
      pricePerKg: r.price_per_kg,
      totalCost: r.total_cost,
      supplier: r.supplier,
      notes: r.notes,
      cowCount: r.cow_count,
      createdAt: r.created_at,
      updatedAt: r.updated_at || r.created_at
    };
  }
  async createTransaction(tx) {
    const createdAt = tx.createdAt || `${tx.date}T08:00:00.000Z`;
    const updatedAt = tx.updatedAt || (/* @__PURE__ */ new Date()).toISOString();
    try {
      this.db.run(
        `INSERT OR REPLACE INTO feed_transactions (id, date, group_name, feed_type, maund, kg, price_per_kg, total_cost, supplier, notes, cow_count, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          tx.id,
          tx.date,
          tx.group,
          tx.feedType,
          tx.maund,
          tx.kg,
          tx.pricePerKg,
          tx.totalCost,
          tx.supplier,
          tx.notes,
          tx.cowCount || 0,
          createdAt,
          updatedAt
        ]
      );
    } catch {
      this.db.run(
        `INSERT OR REPLACE INTO feed_transactions (id, date, group_name, feed_type, maund, kg, price_per_kg, total_cost, supplier, notes, cow_count, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          tx.id,
          tx.date,
          tx.group,
          tx.feedType,
          tx.maund,
          tx.kg,
          tx.pricePerKg,
          tx.totalCost,
          tx.supplier,
          tx.notes,
          tx.cowCount || 0,
          createdAt
        ]
      );
    }
    return { ...tx, createdAt, updatedAt };
  }
  async deleteTransaction(id) {
    this.db.run("DELETE FROM feed_transactions WHERE id = ?", [id]);
    try {
      this.db.run(
        `INSERT OR REPLACE INTO sync_deletions (id, entity_type, entity_id, deleted_at) VALUES (?, ?, ?, ?)`,
        [`DEL_FEED_${id}`, "feedTransaction", id, (/* @__PURE__ */ new Date()).toISOString()]
      );
    } catch {
    }
  }
};
var SQLiteInventoryRepository = class {
  constructor(db) {
    this.db = db;
  }
  async listItems() {
    const rows = this.db.all("SELECT * FROM inventory_items ORDER BY name ASC");
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      category: r.category,
      currentStock: r.current_stock,
      unit: r.unit,
      minStockThreshold: r.min_stock_threshold,
      avgDailyConsumption: r.avg_daily_consumption,
      unitCost: r.unit_cost != null ? Number(r.unit_cost) : 0,
      totalValue: r.total_value != null ? Number(r.total_value) : Number((r.current_stock * (r.unit_cost || 0)).toFixed(2)),
      updatedAt: r.updated_at
    }));
  }
  async findItemById(id) {
    const r = this.db.get("SELECT * FROM inventory_items WHERE id = ?", [id]);
    if (!r) return null;
    return {
      id: r.id,
      name: r.name,
      category: r.category,
      currentStock: r.current_stock,
      unit: r.unit,
      minStockThreshold: r.min_stock_threshold,
      avgDailyConsumption: r.avg_daily_consumption,
      unitCost: r.unit_cost != null ? Number(r.unit_cost) : 0,
      totalValue: r.total_value != null ? Number(r.total_value) : Number((r.current_stock * (r.unit_cost || 0)).toFixed(2)),
      updatedAt: r.updated_at
    };
  }
  async findItemByName(name) {
    const r = this.db.get("SELECT * FROM inventory_items WHERE lower(name) = lower(?)", [name]);
    if (!r) return null;
    return {
      id: r.id,
      name: r.name,
      category: r.category,
      currentStock: r.current_stock,
      unit: r.unit,
      minStockThreshold: r.min_stock_threshold,
      avgDailyConsumption: r.avg_daily_consumption,
      unitCost: r.unit_cost != null ? Number(r.unit_cost) : 0,
      totalValue: r.total_value != null ? Number(r.total_value) : Number((r.current_stock * (r.unit_cost || 0)).toFixed(2)),
      updatedAt: r.updated_at
    };
  }
  async saveItem(item) {
    const updatedAt = item.updatedAt || (/* @__PURE__ */ new Date()).toISOString();
    const avgDailyConsumption = Number(item.avgDailyConsumption || 0);
    const currentStock = Number(item.currentStock != null ? item.currentStock : item.quantity ?? 0);
    const minStockThreshold = Number(item.minStockThreshold != null ? item.minStockThreshold : item.minThreshold ?? 0);
    const unitCost = Number(item.unitCost || 0);
    const totalValue = Number(item.totalValue != null ? item.totalValue : (currentStock * unitCost).toFixed(2));
    this.db.run(
      `INSERT OR REPLACE INTO inventory_items (
        id, name, category, current_stock, unit, min_stock_threshold, avg_daily_consumption, unit_cost, total_value, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        item.id,
        item.name,
        item.category,
        currentStock,
        item.unit,
        minStockThreshold,
        avgDailyConsumption,
        unitCost,
        totalValue,
        updatedAt
      ]
    );
    return { ...item, updatedAt, avgDailyConsumption, currentStock, minStockThreshold, unitCost, totalValue };
  }
  async deleteItem(id) {
    this.db.run("DELETE FROM inventory_transactions WHERE item_id = ?", [id]);
    this.db.run("DELETE FROM inventory_items WHERE id = ?", [id]);
    return true;
  }
  async deleteCategory(category) {
    const items = this.db.all("SELECT id FROM inventory_items WHERE category = ?", [category]);
    for (const it of items) {
      this.db.run("DELETE FROM inventory_transactions WHERE item_id = ?", [it.id]);
    }
    this.db.run("DELETE FROM inventory_items WHERE category = ?", [category]);
    return true;
  }
  async recordTransaction(tx) {
    this.db.run(
      `INSERT INTO inventory_transactions (
        id, item_id, item_name, date, type, quantity, signed_quantity, unit, unit_cost, total_value, reference, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        tx.id,
        tx.itemId,
        tx.itemName,
        tx.date,
        tx.type,
        tx.quantity,
        tx.signedQuantity,
        tx.unit,
        tx.unitCost,
        tx.totalValue,
        tx.reference,
        tx.notes,
        tx.createdAt
      ]
    );
    return tx;
  }
  async listTransactions(itemId, limit = 100) {
    let sql = "SELECT * FROM inventory_transactions WHERE 1=1";
    const params = [];
    if (itemId) {
      sql += " AND item_id = ?";
      params.push(itemId);
    }
    sql += " ORDER BY date DESC, created_at DESC LIMIT ?";
    params.push(limit);
    const rows = this.db.all(sql, params);
    return rows.map((r) => ({
      id: r.id,
      itemId: r.item_id,
      itemName: r.item_name,
      date: r.date,
      type: r.type,
      quantity: r.quantity,
      signedQuantity: r.signed_quantity,
      unit: r.unit,
      unitCost: r.unit_cost,
      totalValue: r.total_value,
      reference: r.reference,
      notes: r.notes,
      createdAt: r.created_at
    }));
  }
};
var SQLiteHealthRepository = class {
  constructor(db) {
    this.db = db;
  }
  async listCases(filters) {
    let sql = "SELECT * FROM health_cases WHERE 1=1";
    const params = [];
    if (filters?.animalId) {
      sql += " AND animal_id = ?";
      params.push(filters.animalId);
    }
    if (filters?.status) {
      sql += " AND status = ?";
      params.push(filters.status);
    }
    if (filters?.fromDate) {
      sql += " AND date >= ?";
      params.push(filters.fromDate);
    }
    if (filters?.toDate) {
      sql += " AND date <= ?";
      params.push(filters.toDate);
    }
    sql += " ORDER BY date DESC";
    const rows = this.db.all(sql, params);
    return rows.map((r) => ({
      id: r.id,
      animalId: r.animal_id,
      date: r.date,
      problem: r.problem,
      symptoms: r.symptoms,
      diagnosis: r.diagnosis,
      medicine: r.medicine,
      dose: r.dose,
      injection: r.injection,
      provider: r.provider,
      cost: r.cost,
      status: r.status,
      followUpDate: r.follow_up_date,
      recoveryDate: r.recovery_date,
      notes: r.notes,
      source: r.source,
      createdAt: r.created_at,
      updatedAt: r.updated_at
    }));
  }
  async findCaseById(id) {
    const r = this.db.get("SELECT * FROM health_cases WHERE id = ?", [id]);
    if (!r) return null;
    return {
      id: r.id,
      animalId: r.animal_id,
      date: r.date,
      problem: r.problem,
      symptoms: r.symptoms,
      diagnosis: r.diagnosis,
      medicine: r.medicine,
      dose: r.dose,
      injection: r.injection,
      provider: r.provider,
      cost: r.cost,
      status: r.status,
      followUpDate: r.follow_up_date,
      recoveryDate: r.recovery_date,
      notes: r.notes,
      source: r.source,
      createdAt: r.created_at,
      updatedAt: r.updated_at
    };
  }
  async createCase(c) {
    const id = c.id || `HEALTH_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    const status = c.status || "Open";
    const createdAt = c.createdAt || (/* @__PURE__ */ new Date()).toISOString();
    const updatedAt = c.updatedAt || (/* @__PURE__ */ new Date()).toISOString();
    this.db.run(
      `INSERT OR REPLACE INTO health_cases (
        id, animal_id, date, problem, symptoms, diagnosis, medicine, dose, injection,
        provider, cost, status, follow_up_date, recovery_date, notes, source, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        c.animalId,
        c.date,
        c.problem,
        c.symptoms,
        c.diagnosis,
        c.medicine,
        c.dose,
        c.injection,
        c.provider,
        c.cost,
        status,
        c.followUpDate,
        c.recoveryDate,
        c.notes,
        c.source,
        createdAt,
        updatedAt
      ]
    );
    return { ...c, id, status, createdAt, updatedAt };
  }
  async updateCase(c) {
    this.db.run(
      `UPDATE health_cases SET
        problem = ?, symptoms = ?, diagnosis = ?, medicine = ?, dose = ?, injection = ?,
        provider = ?, cost = ?, status = ?, follow_up_date = ?, recovery_date = ?, notes = ?, updated_at = ?
       WHERE id = ?`,
      [
        c.problem,
        c.symptoms,
        c.diagnosis,
        c.medicine,
        c.dose,
        c.injection,
        c.provider,
        c.cost,
        c.status,
        c.followUpDate,
        c.recoveryDate,
        c.notes,
        c.updatedAt,
        c.id
      ]
    );
    return c;
  }
  async deleteCase(id) {
    this.db.transaction(() => {
      this.db.run("DELETE FROM health_cases WHERE id = ?", [id]);
      this.db.run("DELETE FROM farm_tasks WHERE linked_record_id = ?", [id]);
      recordSyncDeletion(this.db, "healthCase", id);
    });
  }
};
var SQLiteVaccinationRepository = class {
  constructor(db) {
    this.db = db;
  }
  async listRecords(filters) {
    let sql = "SELECT * FROM vaccination_records WHERE 1=1";
    const params = [];
    if (filters?.animalId) {
      sql += " AND animal_id = ?";
      params.push(filters.animalId);
    }
    if (filters?.status) {
      sql += " AND status = ?";
      params.push(filters.status);
    }
    if (filters?.type) {
      sql += " AND vaccine_type = ?";
      params.push(filters.type);
    }
    sql += " ORDER BY next_due_date ASC";
    const rows = this.db.all(sql, params);
    return rows.map((r) => ({
      id: r.id,
      animalId: r.animal_id,
      vaccineType: r.vaccine_type,
      lastDate: r.last_date,
      nextDueDate: r.next_due_date,
      product: r.product,
      dose: r.dose,
      provider: r.provider,
      cost: r.cost,
      status: r.status,
      notes: r.notes,
      createdAt: r.created_at
    }));
  }
  async createRecord(v) {
    const id = v.id || `VAC_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    const status = v.status || "Completed";
    const createdAt = v.createdAt || (/* @__PURE__ */ new Date()).toISOString();
    const lastDate = v.lastDate || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const nextDueDate = v.nextDueDate || lastDate;
    this.db.run(
      `INSERT OR REPLACE INTO vaccination_records (
        id, animal_id, vaccine_type, last_date, next_due_date, product, dose, provider, cost, status, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        v.animalId,
        v.vaccineType,
        lastDate,
        nextDueDate,
        v.product,
        v.dose,
        v.provider,
        v.cost,
        status,
        v.notes,
        createdAt
      ]
    );
    return { ...v, id, status, createdAt, lastDate, nextDueDate };
  }
  async updateRecord(v) {
    this.db.run(
      `UPDATE vaccination_records SET
        last_date = ?, next_due_date = ?, product = ?, dose = ?, provider = ?, cost = ?, status = ?, notes = ?
       WHERE id = ?`,
      [v.lastDate, v.nextDueDate, v.product, v.dose, v.provider, v.cost, v.status, v.notes, v.id]
    );
    return v;
  }
  async deleteRecord(id) {
    this.db.transaction(() => {
      this.db.run("DELETE FROM vaccination_records WHERE id = ?", [id]);
      this.db.run("DELETE FROM farm_tasks WHERE linked_record_id = ?", [id]);
      recordSyncDeletion(this.db, "vaccination", id);
    });
  }
};
var SQLiteBreedingRepository = class {
  constructor(db) {
    this.db = db;
  }
  async listRecords(animalId) {
    let sql = "SELECT * FROM breeding_records WHERE 1=1";
    const params = [];
    if (animalId) {
      sql += " AND animal_id = ?";
      params.push(animalId);
    }
    sql += " ORDER BY date DESC";
    const rows = this.db.all(sql, params);
    return rows.map((r) => ({
      id: r.id,
      animalId: r.animal_id,
      date: r.date,
      event: r.event,
      companyName: r.company_name,
      sireBreedOrId: r.sire_breed_or_id,
      inseminatorName: r.inseminator_name,
      expectedCalvingDate: r.expected_calving_date,
      recommendedDryOffDate: r.recommended_dry_off_date,
      expectedNextHeatDate: r.expected_next_heat_date,
      expectedCheckDate: r.expected_check_date,
      repeatCount: r.repeat_count != null ? Number(r.repeat_count) : 0,
      actualCalvingDate: r.actual_calving_date,
      followUpDate: r.follow_up_date,
      status: r.status,
      notes: r.notes,
      createdAt: r.created_at
    }));
  }
  async createRecord(b) {
    const id = b.id || `BREED_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    const status = b.status || (b.event === "Insemination" ? "Pending Check" : b.event === "Pregnant" ? "Confirmed Pregnant" : "Completed");
    const createdAt = b.createdAt || (/* @__PURE__ */ new Date()).toISOString();
    this.db.run(
      `INSERT OR REPLACE INTO breeding_records (
        id, animal_id, date, event, company_name, sire_breed_or_id, inseminator_name,
        expected_calving_date, recommended_dry_off_date, expected_next_heat_date,
        expected_check_date, repeat_count, actual_calving_date, follow_up_date, status, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        b.animalId,
        b.date,
        b.event,
        b.companyName || null,
        b.sireBreedOrId,
        b.inseminatorName,
        b.expectedCalvingDate || b.calvingDate || null,
        b.recommendedDryOffDate || null,
        b.expectedNextHeatDate || null,
        b.expectedCheckDate || null,
        b.repeatCount ?? 0,
        b.actualCalvingDate || null,
        b.followUpDate || null,
        status,
        b.notes || null,
        createdAt
      ]
    );
    return { ...b, id, status, createdAt };
  }
  async updateRecord(b) {
    this.db.run(
      `UPDATE breeding_records SET
        date = ?, event = ?, company_name = ?, sire_breed_or_id = ?, inseminator_name = ?,
        expected_calving_date = ?, recommended_dry_off_date = ?, expected_next_heat_date = ?,
        expected_check_date = ?, repeat_count = ?, actual_calving_date = ?, follow_up_date = ?, status = ?, notes = ?
       WHERE id = ?`,
      [
        b.date,
        b.event,
        b.companyName || null,
        b.sireBreedOrId,
        b.inseminatorName,
        b.expectedCalvingDate,
        b.recommendedDryOffDate,
        b.expectedNextHeatDate,
        b.expectedCheckDate || null,
        b.repeatCount ?? 0,
        b.actualCalvingDate,
        b.followUpDate,
        b.status,
        b.notes,
        b.id
      ]
    );
    return b;
  }
  async deleteRecord(id) {
    this.db.transaction(() => {
      this.db.run("DELETE FROM breeding_records WHERE id = ?", [id]);
      this.db.run("DELETE FROM farm_tasks WHERE linked_record_id = ?", [id]);
      recordSyncDeletion(this.db, "breedingRecord", id);
    });
  }
};
var SQLiteGrowthRepository = class {
  constructor(db) {
    this.db = db;
  }
  async listByAnimal(animalId) {
    const sql = animalId ? "SELECT * FROM growth_measurements WHERE animal_id = ? ORDER BY date ASC" : "SELECT * FROM growth_measurements ORDER BY date ASC";
    const params = animalId ? [animalId] : [];
    const rows = this.db.all(sql, params);
    return rows.map((r) => ({
      id: r.id,
      animalId: r.animal_id,
      date: r.date,
      weightKg: r.weight_kg,
      ageDaysAtWeighing: r.age_days_at_weighing,
      averageDailyGain: r.average_daily_gain,
      notes: r.notes,
      createdAt: r.created_at
    }));
  }
  async createMeasurement(g) {
    const id = g.id || `GROWTH_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    const ageDays = Number(g.ageDaysAtWeighing || 0);
    const weight = Number(g.weightKg || 0);
    const createdAt = g.createdAt || (/* @__PURE__ */ new Date()).toISOString();
    this.db.run(
      `INSERT OR REPLACE INTO growth_measurements (id, animal_id, date, weight_kg, age_days_at_weighing, average_daily_gain, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, g.animalId, g.date, weight, ageDays, g.averageDailyGain || null, g.notes || null, createdAt]
    );
    return { ...g, id, ageDaysAtWeighing: ageDays, weightKg: weight, createdAt };
  }
  async updateMeasurement(g) {
    this.db.run(
      `UPDATE growth_measurements SET date = ?, weight_kg = ?, age_days_at_weighing = ?, average_daily_gain = ?, notes = ? WHERE id = ?`,
      [g.date, Number(g.weightKg || 0), Number(g.ageDaysAtWeighing || 0), g.averageDailyGain ?? null, g.notes ?? null, g.id]
    );
    return g;
  }
  async deleteMeasurement(id) {
    this.db.run("DELETE FROM growth_measurements WHERE id = ?", [id]);
    recordSyncDeletion(this.db, "growthMeasurement", id);
  }
};
var SQLiteCustomerRepository = class {
  constructor(db) {
    this.db = db;
  }
  async listAll() {
    const rows = this.db.all("SELECT * FROM customers ORDER BY name ASC");
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      company: r.company,
      phone: r.phone,
      address: r.address,
      defaultRatePerL: r.default_rate_per_l,
      paymentTermsDays: r.payment_terms_days,
      notes: r.notes,
      status: r.status,
      createdAt: r.created_at
    }));
  }
  async findById(id) {
    const r = this.db.get("SELECT * FROM customers WHERE id = ?", [id]);
    if (!r) return null;
    return {
      id: r.id,
      name: r.name,
      company: r.company,
      phone: r.phone,
      address: r.address,
      defaultRatePerL: r.default_rate_per_l,
      paymentTermsDays: r.payment_terms_days,
      notes: r.notes,
      status: r.status,
      createdAt: r.created_at
    };
  }
  async save(c) {
    const id = c.id || `CUST_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    const status = c.status || "Active";
    const defaultRate = Number(c.defaultRatePerL || 0);
    const paymentTerms = Number(c.paymentTermsDays || 0);
    const createdAt = c.createdAt || (/* @__PURE__ */ new Date()).toISOString();
    this.db.run(
      `INSERT OR REPLACE INTO customers (id, name, company, phone, address, default_rate_per_l, payment_terms_days, notes, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, c.name, c.company || null, c.phone || null, c.address || null, defaultRate, paymentTerms, c.notes || null, status, createdAt]
    );
    return { ...c, id, status, defaultRatePerL: defaultRate, paymentTermsDays: paymentTerms, createdAt };
  }
};
var SQLiteDeliveryRepository = class {
  constructor(db) {
    this.db = db;
  }
  async listInvoices(filters) {
    let sql = "SELECT * FROM delivery_invoices WHERE 1=1";
    const params = [];
    if (filters?.customerId) {
      sql += " AND customer_id = ?";
      params.push(filters.customerId);
    }
    if (filters?.fromDate) {
      sql += " AND date >= ?";
      params.push(filters.fromDate);
    }
    if (filters?.toDate) {
      sql += " AND date <= ?";
      params.push(filters.toDate);
    }
    if (filters?.status) {
      sql += " AND status = ?";
      params.push(filters.status);
    }
    sql += " ORDER BY date DESC, time DESC";
    const rows = this.db.all(sql, params);
    return rows.map((r) => ({
      id: r.id,
      invoiceNumber: r.invoice_number,
      customerId: r.customer_id,
      customerName: r.customer_name,
      receiverName: r.receiver_name,
      date: r.date,
      time: r.time,
      litres: r.litres,
      fatPercent: r.fat_percent,
      snfPercent: r.snf_percent,
      ratePerL: r.rate_per_l,
      totalAmount: r.total_amount,
      paymentTerms: r.payment_terms,
      dueDate: r.due_date,
      paidAmount: r.paid_amount,
      remainingBalance: r.remaining_balance,
      status: r.status,
      notes: r.notes,
      createdAt: r.created_at,
      updatedAt: r.updated_at
    }));
  }
  async findById(id) {
    const r = this.db.get("SELECT * FROM delivery_invoices WHERE id = ?", [id]);
    if (!r) return null;
    return {
      id: r.id,
      invoiceNumber: r.invoice_number,
      customerId: r.customer_id,
      customerName: r.customer_name,
      receiverName: r.receiver_name,
      date: r.date,
      time: r.time,
      litres: r.litres,
      fatPercent: r.fat_percent,
      snfPercent: r.snf_percent,
      ratePerL: r.rate_per_l,
      totalAmount: r.total_amount,
      paymentTerms: r.payment_terms,
      dueDate: r.due_date,
      paidAmount: r.paid_amount,
      remainingBalance: r.remaining_balance,
      status: r.status,
      notes: r.notes,
      createdAt: r.created_at,
      updatedAt: r.updated_at
    };
  }
  async saveInvoice(inv) {
    const createdAt = inv.createdAt || `${inv.date}T${inv.time || "09:00"}:00.000Z`;
    const updatedAt = inv.updatedAt || createdAt;
    this.db.run(
      `INSERT OR REPLACE INTO delivery_invoices (
        id, invoice_number, customer_id, customer_name, receiver_name, date, time, litres,
        fat_percent, snf_percent, rate_per_l, total_amount, payment_terms, due_date,
        paid_amount, remaining_balance, status, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        inv.id,
        inv.invoiceNumber,
        inv.customerId,
        inv.customerName,
        inv.receiverName,
        inv.date,
        inv.time,
        inv.litres,
        inv.fatPercent,
        inv.snfPercent,
        inv.ratePerL,
        inv.totalAmount,
        inv.paymentTerms,
        inv.dueDate,
        inv.paidAmount,
        inv.remainingBalance,
        inv.status,
        inv.notes,
        createdAt,
        updatedAt
      ]
    );
    return { ...inv, createdAt, updatedAt };
  }
  async deleteInvoice(id) {
    this.db.transaction(() => {
      this.db.run("DELETE FROM payments WHERE invoice_id = ?", [id]);
      this.db.run("DELETE FROM delivery_invoices WHERE id = ?", [id]);
      this.db.run("DELETE FROM farm_tasks WHERE linked_record_id = ?", [id]);
      recordSyncDeletion(this.db, "invoice", id);
    });
  }
};
var SQLitePaymentRepository = class {
  constructor(db) {
    this.db = db;
  }
  async listByInvoice(invoiceId) {
    const rows = this.db.all("SELECT * FROM payments WHERE invoice_id = ? ORDER BY date DESC", [invoiceId]);
    return rows.map((r) => ({
      id: r.id,
      invoiceId: r.invoice_id,
      customerId: r.customer_id,
      date: r.date,
      amount: r.amount,
      method: r.method,
      reference: r.reference,
      notes: r.notes,
      createdAt: r.created_at
    }));
  }
  async listByCustomer(customerId) {
    const rows = this.db.all("SELECT * FROM payments WHERE customer_id = ? ORDER BY date DESC", [customerId]);
    return rows.map((r) => ({
      id: r.id,
      invoiceId: r.invoice_id,
      customerId: r.customer_id,
      date: r.date,
      amount: r.amount,
      method: r.method,
      reference: r.reference,
      notes: r.notes,
      createdAt: r.created_at
    }));
  }
  async listAll(fromDate, toDate) {
    let sql = "SELECT * FROM payments WHERE 1=1";
    const params = [];
    if (fromDate) {
      sql += " AND date >= ?";
      params.push(fromDate);
    }
    if (toDate) {
      sql += " AND date <= ?";
      params.push(toDate);
    }
    sql += " ORDER BY date DESC";
    const rows = this.db.all(sql, params);
    return rows.map((r) => ({
      id: r.id,
      invoiceId: r.invoice_id,
      customerId: r.customer_id,
      date: r.date,
      amount: r.amount,
      method: r.method,
      reference: r.reference,
      notes: r.notes,
      createdAt: r.created_at
    }));
  }
  async createPayment(p) {
    this.db.run(
      "INSERT OR REPLACE INTO payments (id, invoice_id, customer_id, date, amount, method, reference, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [p.id, p.invoiceId, p.customerId, p.date, p.amount, p.method, p.reference, p.notes, p.createdAt]
    );
    return p;
  }
};
var SQLiteWorkerRepository = class {
  constructor(db) {
    this.db = db;
  }
  async listWorkers() {
    const rows = this.db.all("SELECT * FROM workers ORDER BY name ASC");
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      phone: r.phone,
      role: r.role,
      joiningDate: r.joining_date,
      monthlySalary: r.monthly_salary,
      status: r.status,
      notes: r.notes,
      createdAt: r.created_at
    }));
  }
  async findWorkerById(id) {
    const r = this.db.get("SELECT * FROM workers WHERE id = ?", [id]);
    if (!r) return null;
    return {
      id: r.id,
      name: r.name,
      phone: r.phone,
      role: r.role,
      joiningDate: r.joining_date,
      monthlySalary: r.monthly_salary,
      status: r.status,
      notes: r.notes,
      createdAt: r.created_at
    };
  }
  async saveWorker(w) {
    const joiningDate = w.joiningDate || w.hireDate || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const monthlySalary = w.monthlySalary != null ? w.monthlySalary : w.salary || 0;
    const createdAt = w.createdAt || (/* @__PURE__ */ new Date()).toISOString();
    this.db.run(
      `INSERT OR REPLACE INTO workers (id, name, phone, role, joining_date, monthly_salary, status, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [w.id, w.name, w.phone, w.role, joiningDate, monthlySalary, w.status, w.notes || null, createdAt]
    );
    return w;
  }
  async listTransactions(workerId) {
    let sql = "SELECT * FROM worker_transactions WHERE 1=1";
    const params = [];
    if (workerId) {
      sql += " AND worker_id = ?";
      params.push(workerId);
    }
    sql += " ORDER BY date DESC, created_at DESC";
    const rows = this.db.all(sql, params);
    return rows.map((r) => ({
      id: r.id,
      workerId: r.worker_id,
      workerName: r.worker_name,
      date: r.date,
      type: r.type,
      amount: r.amount,
      notes: r.notes,
      createdAt: r.created_at
    }));
  }
  async createTransaction(tx) {
    const workerName = tx.workerName || "";
    const createdAt = tx.createdAt || (/* @__PURE__ */ new Date()).toISOString();
    this.db.run(
      "INSERT OR REPLACE INTO worker_transactions (id, worker_id, worker_name, date, type, amount, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [tx.id, tx.workerId, workerName, tx.date, tx.type, tx.amount, tx.notes || null, createdAt]
    );
    return tx;
  }
  async deleteWorker(id) {
    this.db.transaction(() => {
      this.db.run("DELETE FROM worker_transactions WHERE worker_id = ?", [id]);
      this.db.run("DELETE FROM workers WHERE id = ?", [id]);
    });
  }
};
var SQLiteExpenseRepository = class {
  constructor(db) {
    this.db = db;
  }
  async listExpenses(filters) {
    let sql = "SELECT * FROM expenses WHERE 1=1";
    const params = [];
    if (filters?.category) {
      sql += " AND category = ?";
      params.push(filters.category);
    }
    if (filters?.fromDate) {
      sql += " AND date >= ?";
      params.push(filters.fromDate);
    }
    if (filters?.toDate) {
      sql += " AND date <= ?";
      params.push(filters.toDate);
    }
    sql += " ORDER BY date DESC";
    const rows = this.db.all(sql, params);
    return rows.map((r) => ({
      id: r.id,
      date: r.date,
      category: r.category,
      amount: r.amount,
      vendor: r.vendor,
      paymentMethod: r.payment_method,
      reference: r.reference,
      notes: r.notes,
      attachmentId: r.attachment_id,
      createdAt: r.created_at,
      updatedAt: r.updated_at || r.created_at
    }));
  }
  async findExpenseById(id) {
    const r = this.db.get("SELECT * FROM expenses WHERE id = ?", [id]);
    if (!r) return null;
    return {
      id: r.id,
      date: r.date,
      category: r.category,
      amount: r.amount,
      vendor: r.vendor,
      paymentMethod: r.payment_method,
      reference: r.reference,
      notes: r.notes,
      attachmentId: r.attachment_id,
      createdAt: r.created_at,
      updatedAt: r.updated_at || r.created_at
    };
  }
  async createExpense(e) {
    const createdAt = e.createdAt || `${e.date}T10:00:00.000Z`;
    const updatedAt = e.updatedAt || (/* @__PURE__ */ new Date()).toISOString();
    const vendor = e.vendor || e.paidTo || "General Supplier";
    const paymentMethod = e.paymentMethod || e.method || "Cash";
    try {
      this.db.run(
        `INSERT OR REPLACE INTO expenses (id, date, category, amount, vendor, payment_method, reference, notes, attachment_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [e.id, e.date, e.category, e.amount, vendor, paymentMethod, e.reference || null, e.notes || null, e.attachmentId || null, createdAt, updatedAt]
      );
    } catch {
      this.db.run(
        `INSERT OR REPLACE INTO expenses (id, date, category, amount, vendor, payment_method, reference, notes, attachment_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [e.id, e.date, e.category, e.amount, vendor, paymentMethod, e.reference || null, e.notes || null, e.attachmentId || null, createdAt]
      );
    }
    return { ...e, vendor, paymentMethod, createdAt, updatedAt };
  }
  async updateExpense(e) {
    const updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    try {
      this.db.run(
        `UPDATE expenses SET date = ?, category = ?, amount = ?, vendor = ?, payment_method = ?, reference = ?, notes = ?, updated_at = ?
         WHERE id = ?`,
        [e.date, e.category, e.amount, e.vendor, e.paymentMethod, e.reference, e.notes, updatedAt, e.id]
      );
    } catch {
      this.db.run(
        `UPDATE expenses SET date = ?, category = ?, amount = ?, vendor = ?, payment_method = ?, reference = ?, notes = ?
         WHERE id = ?`,
        [e.date, e.category, e.amount, e.vendor, e.paymentMethod, e.reference, e.notes, e.id]
      );
    }
    return { ...e, updatedAt };
  }
  async deleteExpense(id) {
    this.db.run("DELETE FROM expenses WHERE id = ?", [id]);
    try {
      this.db.run(
        `INSERT OR REPLACE INTO sync_deletions (id, entity_type, entity_id, deleted_at) VALUES (?, ?, ?, ?)`,
        [`DEL_EXP_${id}`, "expense", id, (/* @__PURE__ */ new Date()).toISOString()]
      );
    } catch {
    }
  }
};
var SQLiteReminderRepository = class {
  constructor(db) {
    this.db = db;
  }
  async listTasks(status) {
    let sql = "SELECT * FROM farm_tasks WHERE 1=1";
    const params = [];
    if (status) {
      sql += " AND status = ?";
      params.push(status);
    }
    sql += " ORDER BY due_date ASC, due_time ASC";
    const rows = this.db.all(sql, params);
    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      sourceModule: r.source_module,
      dueDate: r.due_date,
      dueTime: r.due_time,
      status: r.status,
      linkedRecordId: r.linked_record_id,
      autoKey: r.auto_key,
      notes: r.notes,
      completedAt: r.completed_at,
      createdAt: r.created_at
    }));
  }
  async findTaskByAutoKey(autoKey) {
    const r = this.db.get("SELECT * FROM farm_tasks WHERE auto_key = ?", [autoKey]);
    if (!r) return null;
    return {
      id: r.id,
      title: r.title,
      sourceModule: r.source_module,
      dueDate: r.due_date,
      dueTime: r.due_time,
      status: r.status,
      linkedRecordId: r.linked_record_id,
      autoKey: r.auto_key,
      notes: r.notes,
      completedAt: r.completed_at,
      createdAt: r.created_at
    };
  }
  async saveTask(t) {
    this.db.run(
      `INSERT OR REPLACE INTO farm_tasks (
        id, title, source_module, due_date, due_time, status, linked_record_id, auto_key, notes, completed_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        t.id,
        t.title,
        t.sourceModule,
        t.dueDate,
        t.dueTime,
        t.status,
        t.linkedRecordId,
        t.autoKey,
        t.notes,
        t.completedAt,
        t.createdAt
      ]
    );
    return t;
  }
  async completeTask(id) {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    this.db.run("UPDATE farm_tasks SET status = ?, completed_at = ? WHERE id = ?", ["Completed", now, id]);
  }
  async deleteTask(id) {
    this.db.run("DELETE FROM farm_tasks WHERE id = ?", [id]);
  }
};
var SQLiteSettingsRepository = class {
  constructor(db) {
    this.db = db;
  }
  async getSettings() {
    const r = this.db.get("SELECT * FROM farm_settings LIMIT 1");
    if (!r) {
      throw new Error("Farm settings not initialized");
    }
    let formulas = {};
    if (r.milk_formulas_json) {
      try {
        formulas = JSON.parse(r.milk_formulas_json) || {};
      } catch {
        formulas = {};
      }
    }
    return {
      id: r.id,
      farmName: r.farm_name,
      farmAddress: r.farm_address,
      phone: r.phone,
      email: r.email,
      logoUrl: r.logo_url,
      currency: r.currency,
      dateFormat: r.date_format,
      timeFormat: r.time_format,
      weightUnit: r.weight_unit,
      milkUnit: r.milk_unit,
      feedUnit: r.feed_unit,
      timezone: r.timezone,
      defaultPaymentTermsDays: r.default_payment_terms_days,
      defaultMilkShifts: JSON.parse(r.default_milk_shifts || "[]"),
      reminderMinutes: r.reminder_minutes,
      lowStockHorizonDays: r.low_stock_horizon_days,
      snfLrDivisor: formulas.snfLrDivisor ?? 4,
      snfFatMultiplier: formulas.snfFatMultiplier ?? 0.21,
      snfConstant: formulas.snfConstant ?? 0.36,
      milkPriceFormulaType: formulas.milkPriceFormulaType ?? "base_only",
      milkPriceBaseRate: formulas.milkPriceBaseRate ?? 150,
      milkPriceFatMultiplier: formulas.milkPriceFatMultiplier ?? 0,
      milkPriceSnfMultiplier: formulas.milkPriceSnfMultiplier ?? 0,
      milkPriceTsRate: formulas.milkPriceTsRate ?? 0,
      milkPriceCustomExpression: formulas.milkPriceCustomExpression ?? "{base_rate} * {liters}",
      updatedAt: r.updated_at
    };
  }
  async saveSettings(s) {
    const formulasJson = JSON.stringify({
      snfLrDivisor: s.snfLrDivisor ?? 4,
      snfFatMultiplier: s.snfFatMultiplier ?? 0.21,
      snfConstant: s.snfConstant ?? 0.36,
      milkPriceFormulaType: s.milkPriceFormulaType ?? "base_only",
      milkPriceBaseRate: s.milkPriceBaseRate ?? 150,
      milkPriceFatMultiplier: s.milkPriceFatMultiplier ?? 0,
      milkPriceSnfMultiplier: s.milkPriceSnfMultiplier ?? 0,
      milkPriceTsRate: s.milkPriceTsRate ?? 0,
      milkPriceCustomExpression: s.milkPriceCustomExpression ?? "{base_rate} * {liters}"
    });
    this.db.run(
      `INSERT OR REPLACE INTO farm_settings (
        id, farm_name, farm_address, phone, email, logo_url, currency, date_format, time_format,
        weight_unit, milk_unit, feed_unit, timezone, default_payment_terms_days,
        default_milk_shifts, reminder_minutes, low_stock_horizon_days, milk_formulas_json, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        s.id || "default",
        s.farmName || "BA Dairy Farm",
        s.farmAddress || "Main Farm Complex",
        s.phone || "",
        s.email || "",
        s.logoUrl || null,
        s.currency || "PKR",
        s.dateFormat || "YYYY-MM-DD",
        s.timeFormat || "24h",
        s.weightUnit || "KG",
        s.milkUnit || "Litre",
        s.feedUnit || "Mann",
        s.timezone || "Asia/Karachi",
        s.defaultPaymentTermsDays ?? 0,
        JSON.stringify(s.defaultMilkShifts || ["Morning", "Evening"]),
        s.reminderMinutes ?? 15,
        s.lowStockHorizonDays ?? 7,
        formulasJson,
        s.updatedAt || (/* @__PURE__ */ new Date()).toISOString()
      ]
    );
    return s;
  }
  async getGroups() {
    const rows = this.db.all("SELECT name FROM groups_list ORDER BY name ASC");
    return rows.map((r) => r.name);
  }
  async saveGroups(groups) {
    for (const g of groups) {
      this.db.run("INSERT OR IGNORE INTO groups_list (name) VALUES (?)", [g]);
    }
  }
};
var SQLiteAuditRepository = class {
  constructor(db) {
    this.db = db;
    void this.db;
  }
  async log(_audit) {
  }
  async listLogs(_limit = 100) {
    return [];
  }
};
var SQLiteAttachmentRepository = class {
  constructor(db) {
    this.db = db;
  }
  async saveMetadata(m) {
    this.db.run(
      `INSERT OR REPLACE INTO attachment_metadata (
        id, entity_type, entity_id, file_name, mime_type, size_bytes, local_path, checksum, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [m.id, m.entityType, m.entityId, m.fileName, m.mimeType, m.sizeBytes, m.localPath, m.checksum, m.createdAt]
    );
    return m;
  }
  async getMetadata(entityType, entityId) {
    const rows = this.db.all(
      "SELECT * FROM attachment_metadata WHERE entity_type = ? AND entity_id = ? ORDER BY created_at DESC",
      [entityType, entityId]
    );
    return rows.map((r) => ({
      id: r.id,
      entityType: r.entity_type,
      entityId: r.entity_id,
      fileName: r.file_name,
      mimeType: r.mime_type,
      sizeBytes: r.size_bytes,
      localPath: r.local_path,
      checksum: r.checksum,
      createdAt: r.created_at
    }));
  }
  async deleteMetadata(id) {
    this.db.run("DELETE FROM attachment_metadata WHERE id = ?", [id]);
  }
};

// src/domain/calculations.ts
function calculateAge(dobString, referenceDateString) {
  if (!dobString) {
    return { years: 0, months: 0, days: 0, display: "-" };
  }
  const dob = /* @__PURE__ */ new Date(dobString + "T00:00:00");
  const ref = referenceDateString ? /* @__PURE__ */ new Date(referenceDateString + "T00:00:00") : /* @__PURE__ */ new Date();
  if (isNaN(dob.getTime()) || isNaN(ref.getTime()) || ref < dob) {
    return { years: 0, months: 0, days: 0, display: "0d" };
  }
  let years = ref.getFullYear() - dob.getFullYear();
  let months = ref.getMonth() - dob.getMonth();
  let days = ref.getDate() - dob.getDate();
  if (days < 0) {
    months -= 1;
    const prevMonthLastDay = new Date(ref.getFullYear(), ref.getMonth(), 0).getDate();
    days += prevMonthLastDay;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  let display = "";
  if (years > 0) {
    display = `${years}y ${months}m`;
  } else if (months > 0) {
    display = `${months}m ${days}d`;
  } else {
    display = `${days}d`;
  }
  return { years, months, days, display };
}
function maundToKg(maund) {
  return Number((Math.max(0, Number(maund || 0)) * 40).toFixed(4));
}
function calculateFeedCost(kg, pricePerKg) {
  return Number((Number(kg || 0) * Number(pricePerKg || 0)).toFixed(2));
}
function calculateMilkWeighted(entries, totalActiveCowsCount) {
  let totalLitres = 0;
  let fatProductSum = 0;
  let fatLitresSum = 0;
  let snfProductSum = 0;
  let snfLitresSum = 0;
  let completedCount = 0;
  let sickCount = 0;
  for (const entry of entries) {
    const l = Number(entry.litres || 0);
    totalLitres += l;
    if (entry.reason === "Sick") {
      sickCount++;
    }
    if (l > 0 || entry.reason && entry.reason !== "Normal") {
      completedCount++;
    }
    if (l > 0 && entry.fatPercent != null && !isNaN(Number(entry.fatPercent))) {
      fatProductSum += l * Number(entry.fatPercent);
      fatLitresSum += l;
    }
    if (l > 0 && entry.snfPercent != null && !isNaN(Number(entry.snfPercent))) {
      snfProductSum += l * Number(entry.snfPercent);
      snfLitresSum += l;
    }
  }
  const weightedFat = fatLitresSum > 0 ? Number((fatProductSum / fatLitresSum).toFixed(2)) : null;
  const weightedSnf = snfLitresSum > 0 ? Number((snfProductSum / snfLitresSum).toFixed(2)) : null;
  const remainingCount = Math.max(0, totalActiveCowsCount - completedCount);
  return {
    totalLitres: Number(totalLitres.toFixed(2)),
    weightedFat,
    weightedSnf,
    cowsCount: totalActiveCowsCount,
    completedCount,
    remainingCount,
    sickCount
  };
}
function addDays(dateStr, days) {
  if (!dateStr || typeof dateStr !== "string") return "";
  const parts = dateStr.split("-");
  if (parts.length < 3) return "";
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  const d = parseInt(parts[2], 10);
  if (isNaN(y) || isNaN(m) || isNaN(d)) return "";
  const date = new Date(Date.UTC(y, m - 1, d + Number(days || 0)));
  if (isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}
function calculateBreedingPredictions(params) {
  let expectedCalvingDate;
  let recommendedDryOffDate;
  let expectedNextHeatDate;
  if (params.inseminationDate) {
    expectedCalvingDate = addDays(params.inseminationDate, 283);
    recommendedDryOffDate = addDays(expectedCalvingDate, -60);
  }
  if (params.lastHeatDate && !params.isPregnant) {
    expectedNextHeatDate = addDays(params.lastHeatDate, 21);
  }
  return {
    expectedCalvingDate,
    recommendedDryOffDate,
    expectedNextHeatDate
  };
}
function calculateDaysRemaining(currentStock, avgDailyConsumption) {
  if (!avgDailyConsumption || avgDailyConsumption <= 0) {
    return null;
  }
  return Number((Math.max(0, currentStock) / avgDailyConsumption).toFixed(1));
}
function calculateInvoiceBalance(totalAmount, paidAmount, dueDate, referenceDate = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)) {
  const remainingBalance = Math.max(0, Number((totalAmount - paidAmount).toFixed(2)));
  if (totalAmount <= 0) {
    return { remainingBalance: 0, status: "Unpaid" };
  }
  if (remainingBalance <= 0) {
    return { remainingBalance: 0, status: "Paid" };
  }
  if (paidAmount > 0) {
    const isOverdue2 = referenceDate > dueDate;
    return { remainingBalance, status: isOverdue2 ? "Overdue" : "Partially Paid" };
  }
  const isOverdue = referenceDate > dueDate;
  return { remainingBalance, status: isOverdue ? "Overdue" : "Unpaid" };
}
function reconcileMilkSales(totalProduced, totalDelivered) {
  const discrepancy = Number((totalProduced - totalDelivered).toFixed(2));
  return {
    totalProduced,
    totalDelivered,
    discrepancy,
    // Positive = more produced than sold (farm use / retained / calf milk), Negative = more delivered than produced!
    percentageSold: totalProduced > 0 ? Number((totalDelivered / totalProduced * 100).toFixed(1)) : 0
  };
}

// src/domain/services/AnimalService.ts
var AnimalService = class {
  constructor(animalRepo, auditRepo, reminderRepo, healthRepo) {
    this.animalRepo = animalRepo;
    this.auditRepo = auditRepo;
    this.reminderRepo = reminderRepo;
    this.healthRepo = healthRepo;
  }
  async getAnimal(idOrIdentifier) {
    let animal = await this.animalRepo.findById(idOrIdentifier);
    if (!animal) {
      animal = await this.animalRepo.findByIdentifier(idOrIdentifier);
    }
    if (!animal) return null;
    const age = calculateAge(animal.dob);
    return {
      ...animal,
      calculatedAge: age.display
    };
  }
  async listAnimals(filters) {
    const list = await this.animalRepo.listAll(filters);
    return list.map((a) => ({
      ...a,
      calculatedAge: calculateAge(a.dob).display
    }));
  }
  async registerAnimal(data, user = "Operator") {
    const tagToCheck = (data.tag1 || data.id || "").trim();
    const existingById = await this.animalRepo.findById(data.id.trim());
    const existingByTag = tagToCheck ? await this.animalRepo.findByIdentifier(tagToCheck) : null;
    if (existingById || existingByTag) {
      const dupId = (existingById || existingByTag).id;
      throw new Error(`Duplicate tag number: "${tagToCheck || data.id}" is already assigned to animal "${dupId}".`);
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const isFarmBornCalf = data.origin === "Farm Born" && (data.stage === "Calf" || data.dob && (() => {
      const a = calculateAge(data.dob);
      return a.years === 0 && a.months < 12;
    })());
    const resolvedGroup = isFarmBornCalf && (!data.group || data.group === "High" || data.group === "Calf" || data.group === "Calves") ? "Calf" : data.group;
    const animal = {
      ...data,
      id: data.id.trim(),
      tag1: (data.tag1 || data.id).trim(),
      cowNumber: (data.cowNumber || data.id).trim(),
      group: resolvedGroup,
      createdAt: now,
      updatedAt: now
    };
    const saved = await this.animalRepo.create(animal);
    await this.auditRepo.log({
      id: `AUDIT_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      timestamp: now,
      action: "CREATE",
      module: "ANIMAL",
      recordId: animal.id,
      newValues: animal,
      user
    });
    return saved;
  }
  async updateAnimal(id, updates, reason, user = "Operator") {
    const current = await this.animalRepo.findById(id);
    if (!current) {
      throw new Error(`Animal ${id} not found.`);
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const updated = {
      ...current,
      ...updates,
      updatedAt: now
    };
    if (updates.status && updates.status !== current.status) {
      await this.animalRepo.addStatusHistory({
        id: `HIST_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        animalId: id,
        changeType: "STATUS",
        oldValue: current.status,
        newValue: updates.status,
        date: now.slice(0, 10),
        reason,
        user,
        createdAt: now
      });
    }
    if (updates.group && updates.group !== current.group) {
      await this.animalRepo.addStatusHistory({
        id: `HIST_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        animalId: id,
        changeType: "GROUP",
        oldValue: current.group,
        newValue: updates.group,
        date: now.slice(0, 10),
        reason,
        user,
        createdAt: now
      });
    }
    if (updates.reproStatus && updates.reproStatus !== current.reproStatus) {
      await this.animalRepo.addStatusHistory({
        id: `HIST_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        animalId: id,
        changeType: "REPRODUCTIVE",
        oldValue: current.reproStatus,
        newValue: updates.reproStatus,
        date: now.slice(0, 10),
        reason,
        user,
        createdAt: now
      });
    }
    if (updates.milkStatus && updates.milkStatus !== current.milkStatus) {
      await this.animalRepo.addStatusHistory({
        id: `HIST_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        animalId: id,
        changeType: "MILK",
        oldValue: current.milkStatus,
        newValue: updates.milkStatus,
        date: now.slice(0, 10),
        reason,
        user,
        createdAt: now
      });
    }
    if (updates.stage && updates.stage !== current.stage) {
      await this.animalRepo.addStatusHistory({
        id: `HIST_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        animalId: id,
        changeType: "STAGE",
        oldValue: current.stage,
        newValue: updates.stage,
        date: now.slice(0, 10),
        reason,
        user,
        createdAt: now
      });
      if (this.reminderRepo) {
        const label = current.cowNumber || current.tag1 || id;
        await this.reminderRepo.saveTask({
          id: `TASK_STAGE_MAN_${id}_${Date.now()}`,
          title: `Stage Changed: ${label} (${current.stage} \u2192 ${updates.stage})`,
          sourceModule: "tasks",
          dueDate: now.slice(0, 10),
          dueTime: (/* @__PURE__ */ new Date()).toTimeString().slice(0, 5),
          status: "Due",
          linkedRecordId: id,
          notes: `Manual stage change by ${user}: ${current.stage} \u2192 ${updates.stage}. ${reason || ""}`.trim(),
          createdAt: now
        }).catch(() => {
        });
      }
    }
    const saved = await this.animalRepo.update(updated);
    await this.auditRepo.log({
      id: `AUDIT_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      timestamp: now,
      action: "UPDATE",
      module: "ANIMAL",
      recordId: id,
      oldValues: current,
      newValues: updated,
      reason,
      user
    });
    return saved;
  }
  async markSold(id, saleDate, buyer, salePrice, notes, user = "Operator") {
    const updated = await this.updateAnimal(
      id,
      {
        status: "Sold",
        milkStatus: "Not Milking",
        reproStatus: "N/A",
        saleDate,
        buyer,
        salePrice,
        notes: notes ? `${notes} (Sold on ${saleDate})` : `Sold to ${buyer}`
      },
      `Animal sold to ${buyer} for ${salePrice}`,
      user
    );
    if (this.reminderRepo) {
      try {
        const tasks = await this.reminderRepo.listTasks();
        const animalTasks = tasks.filter((t) => t.linkedRecordId === id && t.status !== "Completed" && t.status !== "Cancelled");
        for (const t of animalTasks) {
          await this.reminderRepo.saveTask({ ...t, status: "Cancelled" });
        }
      } catch (err) {
        console.warn("Could not cancel reminders on animal sale:", err);
      }
    }
    await this.animalRepo.purgeAnimalCompletely(id);
    return { ...updated, purged: true };
  }
  async markDeceased(id, deathDate, deathReason, notes, user = "Operator") {
    const updated = await this.updateAnimal(
      id,
      {
        status: "Deceased",
        milkStatus: "Not Milking",
        reproStatus: "N/A",
        deathDate,
        deathReason,
        notes: notes ? `${notes} (Deceased on ${deathDate})` : deathReason
      },
      `Animal deceased: ${deathReason}`,
      user
    );
    if (this.healthRepo) {
      try {
        const cases = await this.healthRepo.listCases({ animalId: id });
        const openCases = cases.filter((c) => c.status !== "Closed" && c.status !== "Recovered");
        for (const c of openCases) {
          await this.healthRepo.updateCase({
            ...c,
            status: "Closed",
            notes: c.notes ? `${c.notes} (Closed: Animal deceased)` : "Closed: Animal deceased",
            recoveryDate: deathDate,
            updatedAt: (/* @__PURE__ */ new Date()).toISOString()
          });
        }
      } catch (err) {
        console.warn("Could not close health cases on animal death:", err);
      }
    }
    if (this.reminderRepo) {
      try {
        const tasks = await this.reminderRepo.listTasks();
        const animalTasks = tasks.filter((t) => t.linkedRecordId === id && t.status !== "Completed" && t.status !== "Cancelled");
        for (const t of animalTasks) {
          await this.reminderRepo.saveTask({ ...t, status: "Cancelled" });
        }
      } catch (err) {
        console.warn("Could not cancel reminders on animal death:", err);
      }
    }
    await this.animalRepo.purgeAnimalCompletely(id);
    return { ...updated, purged: true };
  }
  async bulkUpdateGroup(animalIds, newGroup, reason, user = "Operator") {
    const results = [];
    for (const id of animalIds) {
      const res = await this.updateAnimal(id, { group: newGroup }, reason || `Bulk group assignment to ${newGroup}`, user);
      results.push(res);
    }
    return results;
  }
  async getTimeline(animalId) {
    const history = await this.animalRepo.getStatusHistory(animalId);
    return history.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
};

// src/domain/services/MilkCalculationService.ts
function weightedAvg(existingVal, existingVol, newVal, newVol) {
  if (newVal == null && existingVal == null) return void 0;
  if (existingVal == null) return newVal;
  if (newVal == null) return existingVal;
  const totalVol = existingVol + newVol;
  if (totalVol <= 0) return newVal;
  return Math.round((existingVal * existingVol + newVal * newVol) / totalVol * 100) / 100;
}
function classifyShift(shift) {
  const s = (shift || "").trim().toLowerCase();
  if (s === "morning") return "morning";
  if (s === "evening") return "evening";
  return "other";
}
function overwriteBreakdown(existing, prevMorning, prevEvening, prevOther, shiftName, newShiftLitres) {
  const map = { ...existing || {} };
  if (!existing) {
    if (prevMorning > 0) map["Morning"] = prevMorning;
    if (prevEvening > 0) map["Evening"] = prevEvening;
    if (prevOther > 0) map["Other"] = prevOther;
  }
  const key = (shiftName || "Other").trim();
  const oldShiftLitres = Number(map[key] || 0);
  map[key] = Math.round(newShiftLitres * 100) / 100;
  let morningLitres = 0;
  let eveningLitres = 0;
  let otherLitres = 0;
  for (const [k, val] of Object.entries(map)) {
    const v = Number(val || 0);
    const b = classifyShift(k);
    if (b === "morning") morningLitres += v;
    else if (b === "evening") eveningLitres += v;
    else otherLitres += v;
  }
  morningLitres = Math.round(morningLitres * 100) / 100;
  eveningLitres = Math.round(eveningLitres * 100) / 100;
  otherLitres = Math.round(otherLitres * 100) / 100;
  const totalLitres = Math.round((morningLitres + eveningLitres + otherLitres) * 100) / 100;
  return { map, oldShiftLitres, morningLitres, eveningLitres, otherLitres, totalLitres };
}
var MilkCalculationService = class {
  constructor(milkRepo, animalRepo, healthRepo, reminderRepo, auditRepo) {
    this.milkRepo = milkRepo;
    this.animalRepo = animalRepo;
    this.healthRepo = healthRepo;
    this.reminderRepo = reminderRepo;
    this.auditRepo = auditRepo;
  }
  async getDailyTotals(fromDate, toDate) {
    return this.milkRepo.listDailyTotals(fromDate, toDate);
  }
  async getIndividualDaily(date, animalId) {
    return this.milkRepo.listIndividualDaily(date, animalId);
  }
  async getDailyAudit(date, module2) {
    return this.milkRepo.listDailyAudit(date, module2);
  }
  async saveTotalMilk(entry, user = "Operator") {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const addedLitres = Number(entry.totalLitres || 0);
    if (addedLitres <= 0) {
      throw new Error("Milk litres must be greater than 0.");
    }
    const newFat = entry.fatPercent != null ? Number(entry.fatPercent) : void 0;
    const newLr = entry.lr != null ? Number(entry.lr) : void 0;
    const newSnf = entry.snfPercent != null ? Number(entry.snfPercent) : void 0;
    const newRate = entry.calculatedRate != null ? Number(entry.calculatedRate) : void 0;
    const newAmount = entry.calculatedAmount != null ? Number(entry.calculatedAmount) : void 0;
    const bucket = classifyShift(entry.shift);
    const existing = await this.milkRepo.findDailyTotal(entry.date);
    const activeFemales = await this.animalRepo.listAll({ sex: "Female", status: "Active" });
    const milkingCows = activeFemales.filter(
      (a) => a.milkStatus === "Milking" && // must be explicitly Milking (excludes Dry / Not Milking)
      a.stage === "Adult"
      // exclude Calf / Heifer stages
    );
    const prevTotal = existing ? existing.totalLitres : 0;
    const bd = overwriteBreakdown(
      existing?.shiftBreakdown,
      existing?.morningLitres || 0,
      existing?.eveningLitres || 0,
      existing?.otherLitres || 0,
      entry.shift,
      addedLitres
    );
    const prevOtherShiftsVol = Math.max(0, prevTotal - bd.oldShiftLitres);
    const prevOtherAmount = existing?.calculatedAmount != null && prevTotal > 0 ? Math.max(0, existing.calculatedAmount * (prevOtherShiftsVol / prevTotal)) : 0;
    const updatedDaily = {
      date: entry.date,
      totalLitres: bd.totalLitres,
      morningLitres: bd.morningLitres,
      eveningLitres: bd.eveningLitres,
      otherLitres: bd.otherLitres,
      shiftBreakdown: bd.map,
      avgFatPercent: weightedAvg(existing?.avgFatPercent, prevOtherShiftsVol, newFat, addedLitres),
      avgLr: weightedAvg(existing?.avgLr, prevOtherShiftsVol, newLr, addedLitres),
      avgSnfPercent: weightedAvg(existing?.avgSnfPercent, prevOtherShiftsVol, newSnf, addedLitres),
      calculatedRate: weightedAvg(existing?.calculatedRate, prevOtherShiftsVol, newRate, addedLitres),
      calculatedAmount: newAmount != null || existing?.calculatedAmount != null ? Math.round((prevOtherAmount + (newAmount || 0)) * 100) / 100 : void 0,
      milkingCows: milkingCows.length || existing?.milkingCows || 0,
      mode: existing?.mode === "individual" ? "individual" : "total",
      notes: entry.notes ? existing?.notes ? `${existing.notes}; ${entry.shift}: ${entry.notes}` : `${entry.shift}: ${entry.notes}` : existing?.notes,
      updatedAt: now
    };
    const saved = await this.milkRepo.upsertDailyTotal(updatedDaily);
    try {
      if (milkingCows.length > 0 && addedLitres > 0) {
        const existingIndList = await this.milkRepo.listIndividualDaily(entry.date);
        const existingIndMap = new Map(existingIndList.map((r) => [r.animalId, r]));
        const cowWeights = [];
        for (const cow of milkingCows) {
          try {
            const hist = await this.milkRepo.listAnimalDailyHistory(cow.id, 7);
            const totalHistL = hist.reduce((sum, h) => sum + (h.totalLitres || 0), 0);
            const avgL = hist.length > 0 ? totalHistL / hist.length : 10;
            cowWeights.push({ animalId: cow.id, avgLitres: Math.max(1, avgL) });
          } catch {
            cowWeights.push({ animalId: cow.id, avgLitres: 10 });
          }
        }
        const sumWeights = cowWeights.reduce((s, w) => s + w.avgLitres, 0);
        const upserts = cowWeights.map((w) => {
          const share = sumWeights > 0 ? w.avgLitres / sumWeights : 1 / milkingCows.length;
          const cowAdded = Math.round(addedLitres * share * 10) / 10;
          const prevCow = existingIndMap.get(w.animalId);
          const prevCowTotal = prevCow ? prevCow.totalLitres : 0;
          const cowBd = overwriteBreakdown(
            prevCow?.shiftBreakdown,
            prevCow?.morningLitres || 0,
            prevCow?.eveningLitres || 0,
            prevCow?.otherLitres || 0,
            entry.shift,
            cowAdded
          );
          return {
            date: entry.date,
            animalId: w.animalId,
            totalLitres: cowBd.totalLitres,
            morningLitres: cowBd.morningLitres,
            eveningLitres: cowBd.eveningLitres,
            otherLitres: cowBd.otherLitres,
            shiftBreakdown: cowBd.map,
            avgFatPercent: weightedAvg(prevCow?.avgFatPercent, prevCowTotal, newFat, cowAdded),
            avgSnfPercent: weightedAvg(prevCow?.avgSnfPercent, prevCowTotal, newSnf, cowAdded),
            reason: prevCow?.reason || "Normal",
            notes: `Accumulated ${entry.shift} (${cowAdded} L)`,
            updatedAt: now
          };
        });
        await this.milkRepo.upsertIndividualDailyBatch(entry.date, upserts);
      }
    } catch (distErr) {
      console.warn("Milk auto-distribution error:", distErr);
    }
    await this.milkRepo.logDailyAudit({
      id: `DAUDIT_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      date: entry.date,
      module: "MILK",
      shiftLabel: entry.shift,
      addedValue: addedLitres,
      unit: "L",
      enteredBy: user,
      enteredAt: now
    });
    const taskKey = `DAILY_MILK_${entry.date}_${entry.shift}`;
    const task = await this.reminderRepo.findTaskByAutoKey(taskKey);
    if (task) {
      await this.reminderRepo.completeTask(task.id);
    }
    return saved;
  }
  async saveIndividualShift(params) {
    const user = params.user || "Operator";
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const bucket = classifyShift(params.shift);
    const activeFemales = await this.animalRepo.listAll({ sex: "Female", status: "Active" });
    const requiredCows = activeFemales.filter(
      (a) => a.milkStatus === "Milking" && a.stage === "Adult"
    );
    if (!params.entries || params.entries.length === 0) {
      throw new Error("Please enter milk for at least one cow.");
    }
    const metrics = calculateMilkWeighted(params.entries, requiredCows.length);
    const existingIndList = await this.milkRepo.listIndividualDaily(params.date);
    const existingIndMap = new Map(existingIndList.map((r) => [r.animalId, r]));
    const indRecords = params.entries.map((e) => {
      const cowAdded = Number(e.litres || 0);
      const cowFat = e.fatPercent != null ? Number(e.fatPercent) : void 0;
      const cowSnf = e.snfPercent != null ? Number(e.snfPercent) : void 0;
      const prev = existingIndMap.get(e.animalId);
      const prevTotal2 = prev ? prev.totalLitres : 0;
      const cowBd = overwriteBreakdown(
        prev?.shiftBreakdown,
        prev?.morningLitres || 0,
        prev?.eveningLitres || 0,
        prev?.otherLitres || 0,
        params.shift,
        cowAdded
      );
      const prevOtherCowVol = Math.max(0, prevTotal2 - cowBd.oldShiftLitres);
      return {
        date: params.date,
        animalId: e.animalId,
        totalLitres: cowBd.totalLitres,
        morningLitres: cowBd.morningLitres,
        eveningLitres: cowBd.eveningLitres,
        otherLitres: cowBd.otherLitres,
        shiftBreakdown: cowBd.map,
        avgFatPercent: weightedAvg(prev?.avgFatPercent, prevOtherCowVol, cowFat, cowAdded),
        avgSnfPercent: weightedAvg(prev?.avgSnfPercent, prevOtherCowVol, cowSnf, cowAdded),
        reason: e.reason,
        notes: e.notes || prev?.notes,
        updatedAt: now
      };
    });
    await this.milkRepo.upsertIndividualDailyBatch(params.date, indRecords);
    const existingTotal = await this.milkRepo.findDailyTotal(params.date);
    const prevTotal = existingTotal ? existingTotal.totalLitres : 0;
    const addedLitres = metrics.totalLitres;
    const bd = overwriteBreakdown(
      existingTotal?.shiftBreakdown,
      existingTotal?.morningLitres || 0,
      existingTotal?.eveningLitres || 0,
      existingTotal?.otherLitres || 0,
      params.shift,
      addedLitres
    );
    const prevOtherVol = Math.max(0, prevTotal - bd.oldShiftLitres);
    const prevOtherAmount = existingTotal?.calculatedAmount != null && prevTotal > 0 ? Math.max(0, existingTotal.calculatedAmount * (prevOtherVol / prevTotal)) : 0;
    const totalRecord = {
      date: params.date,
      totalLitres: bd.totalLitres,
      morningLitres: bd.morningLitres,
      eveningLitres: bd.eveningLitres,
      otherLitres: bd.otherLitres,
      shiftBreakdown: bd.map,
      avgFatPercent: weightedAvg(
        existingTotal?.avgFatPercent,
        prevOtherVol,
        params.fatPercent ?? metrics.weightedFat ?? void 0,
        addedLitres
      ),
      avgLr: weightedAvg(
        existingTotal?.avgLr,
        prevOtherVol,
        params.lr,
        addedLitres
      ),
      avgSnfPercent: weightedAvg(
        existingTotal?.avgSnfPercent,
        prevOtherVol,
        params.snfPercent ?? metrics.weightedSnf ?? void 0,
        addedLitres
      ),
      calculatedRate: weightedAvg(
        existingTotal?.calculatedRate,
        prevOtherVol,
        params.calculatedRate,
        addedLitres
      ),
      calculatedAmount: params.calculatedAmount != null || existingTotal?.calculatedAmount != null ? Math.round((prevOtherAmount + (params.calculatedAmount || 0)) * 100) / 100 : void 0,
      milkingCows: requiredCows.length,
      mode: "individual",
      notes: `Individual grid (${params.shift}): ${params.entries.length} cows (${metrics.sickCount} sick)`,
      updatedAt: now
    };
    const savedTotal = await this.milkRepo.upsertDailyTotal(totalRecord);
    for (const e of params.entries) {
      if (e.reason === "Sick") {
        const existingCases = await this.healthRepo.listCases({
          animalId: e.animalId,
          fromDate: params.date,
          toDate: params.date
        });
        const alreadyReported = existingCases.some((c) => c.source === "MILK_ENTRY");
        if (!alreadyReported) {
          const followUpDate = addDays(params.date, 1);
          await this.healthRepo.createCase({
            id: `HEALTH_AUTO_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
            animalId: e.animalId,
            date: params.date,
            problem: e.notes || "Reported sick during milk collection",
            symptoms: "Identified during milking",
            status: "Open",
            followUpDate,
            source: "MILK_ENTRY",
            notes: `Auto-generated from ${params.shift} milk entry on ${params.date}`,
            createdAt: now,
            updatedAt: now
          });
          await this.reminderRepo.saveTask({
            id: `TASK_HEALTH_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
            title: `Health follow-up: Sick Cow ${e.animalId}`,
            sourceModule: "health",
            dueDate: followUpDate,
            dueTime: "09:00",
            status: "Due",
            linkedRecordId: e.animalId,
            createdAt: now
          });
        }
      }
    }
    await this.milkRepo.logDailyAudit({
      id: `DAUDIT_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      date: params.date,
      module: "MILK",
      shiftLabel: params.shift,
      addedValue: addedLitres,
      unit: "L",
      enteredBy: user,
      enteredAt: now
    });
    void this.auditRepo;
    return { total: savedTotal, metrics };
  }
  async revertDailyEntry(auditId) {
    const logs = await this.milkRepo.listDailyAudit(void 0, "MILK");
    const target = logs.find((l) => l.id === auditId);
    if (!target) {
      throw new Error("Audit entry not found.");
    }
    const daily = await this.milkRepo.findDailyTotal(target.date);
    if (!daily) return null;
    const bucket = classifyShift(target.shiftLabel || "");
    const sub = Number(target.addedValue || 0);
    const updated = {
      ...daily,
      totalLitres: Math.max(0, Math.round((daily.totalLitres - sub) * 100) / 100),
      morningLitres: bucket === "morning" ? Math.max(0, Math.round((daily.morningLitres - sub) * 100) / 100) : daily.morningLitres,
      eveningLitres: bucket === "evening" ? Math.max(0, Math.round((daily.eveningLitres - sub) * 100) / 100) : daily.eveningLitres,
      otherLitres: bucket === "other" ? Math.max(0, Math.round((daily.otherLitres - sub) * 100) / 100) : daily.otherLitres,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    return this.milkRepo.upsertDailyTotal(updated);
  }
  async unlockShift(_date, _shift, _reason, _user = "Supervisor") {
    return null;
  }
};

// src/domain/services/FeedInventoryService.ts
var FeedInventoryService = class {
  constructor(feedRepo, inventoryRepo, reminderRepo, auditRepo) {
    this.feedRepo = feedRepo;
    this.inventoryRepo = inventoryRepo;
    this.reminderRepo = reminderRepo;
    this.auditRepo = auditRepo;
  }
  async recordFeedConsumption(params) {
    const kg = maundToKg(params.maund);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const existingList = await this.feedRepo.listTransactions(params.date, params.date, params.group);
    const existing = existingList.find(
      (tx) => tx.feedType.toLowerCase().trim() === params.feedType.toLowerCase().trim()
    );
    let saved;
    if (existing) {
      const combinedMaund = Number(existing.maund) + Number(params.maund);
      const combinedKg = maundToKg(combinedMaund);
      const effectivePrice = Number(params.pricePerKg) || existing.pricePerKg || 0;
      const combinedCost = calculateFeedCost(combinedKg, effectivePrice);
      const updatedTx = {
        ...existing,
        maund: combinedMaund,
        kg: combinedKg,
        pricePerKg: effectivePrice,
        totalCost: combinedCost,
        cowCount: params.cowCount || existing.cowCount,
        notes: params.notes ? existing.notes ? `${existing.notes}; ${params.notes}` : params.notes : existing.notes
      };
      saved = await this.feedRepo.createTransaction(updatedTx);
      await this.auditRepo.log({
        id: `AUDIT_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        timestamp: now,
        action: "UPDATE",
        module: "FEED",
        recordId: saved.id,
        oldValues: existing,
        newValues: saved,
        user: params.user || "Operator"
      });
    } else {
      const totalCost = calculateFeedCost(kg, params.pricePerKg);
      const tx = {
        id: `FEED_TX_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        date: params.date,
        group: params.group,
        feedType: params.feedType,
        maund: Number(params.maund),
        kg,
        pricePerKg: Number(params.pricePerKg),
        totalCost,
        supplier: params.supplier,
        notes: params.notes,
        cowCount: params.cowCount,
        createdAt: now
      };
      saved = await this.feedRepo.createTransaction(tx);
      await this.auditRepo.log({
        id: `AUDIT_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        timestamp: now,
        action: "CREATE",
        module: "FEED",
        recordId: saved.id,
        newValues: saved,
        user: params.user || "Operator"
      });
    }
    const invItem = await this.inventoryRepo.findItemByName(params.feedType);
    if (invItem) {
      let qtyToDeduct = kg;
      const unitUpper = (invItem.unit || "").toUpperCase();
      if (unitUpper === "MAUND") {
        qtyToDeduct = Number(params.maund);
      } else if (unitUpper === "KG") {
        qtyToDeduct = kg;
      }
      await this.recordStockMovement({
        itemId: invItem.id,
        date: params.date,
        type: "STOCK_OUT",
        quantity: qtyToDeduct,
        unitCost: params.pricePerKg,
        reference: saved.id,
        notes: `Feed consumption for group ${params.group} (${params.maund} Maund = ${kg} KG)`,
        user: params.user
      });
    }
    return saved;
  }
  async updateFeedConsumption(id, updates, user = "Operator") {
    const existing = this.feedRepo.findTransactionById ? await this.feedRepo.findTransactionById(id) : (await this.feedRepo.listTransactions()).find((t) => t.id === id) || null;
    if (!existing) throw new Error(`Feed transaction ${id} not found.`);
    const nextMaund = updates.maund != null ? Number(updates.maund) : Number(existing.maund);
    const nextKg = maundToKg(nextMaund);
    const nextPrice = updates.pricePerKg != null ? Number(updates.pricePerKg) : Number(existing.pricePerKg || 0);
    const nextTotalCost = calculateFeedCost(nextKg, nextPrice);
    const nextFeedType = updates.feedType ?? existing.feedType;
    const oldInv = await this.inventoryRepo.findItemByName(existing.feedType);
    const newInv = await this.inventoryRepo.findItemByName(nextFeedType);
    const dateForMovement = updates.date || existing.date;
    if (oldInv && newInv && oldInv.id === newInv.id) {
      const unitUpper = (newInv.unit || "").toUpperCase();
      const diff = unitUpper === "MAUND" ? nextMaund - Number(existing.maund) : nextKg - Number(existing.kg);
      if (Math.abs(diff) > 1e-4) {
        await this.recordStockMovement({
          itemId: newInv.id,
          date: dateForMovement,
          type: diff > 0 ? "STOCK_OUT" : "STOCK_IN",
          quantity: Math.abs(diff),
          unitCost: nextPrice,
          reference: id,
          notes: `Adjusted feed edit for ${updates.group || existing.group}`,
          user
        });
      }
    } else {
      if (oldInv) {
        const unitUpper = (oldInv.unit || "").toUpperCase();
        const restoreQty = unitUpper === "MAUND" ? Number(existing.maund) : Number(existing.kg);
        await this.recordStockMovement({
          itemId: oldInv.id,
          date: dateForMovement,
          type: "STOCK_IN",
          quantity: restoreQty,
          unitCost: existing.pricePerKg,
          reference: id,
          notes: `Restored stock after feed edit (${existing.feedType})`,
          user
        });
      }
      if (newInv) {
        const unitUpper = (newInv.unit || "").toUpperCase();
        const deductQty = unitUpper === "MAUND" ? nextMaund : nextKg;
        await this.recordStockMovement({
          itemId: newInv.id,
          date: dateForMovement,
          type: "STOCK_OUT",
          quantity: deductQty,
          unitCost: nextPrice,
          reference: id,
          notes: `Deducted stock after feed edit (${nextFeedType})`,
          user
        });
      }
    }
    const updated = {
      ...existing,
      ...updates,
      id,
      feedType: nextFeedType,
      maund: nextMaund,
      kg: nextKg,
      pricePerKg: nextPrice,
      totalCost: nextTotalCost
    };
    const saved = await this.feedRepo.createTransaction(updated);
    await this.auditRepo.log({
      id: `AUDIT_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      action: "UPDATE",
      module: "FEED",
      recordId: id,
      oldValues: existing,
      newValues: saved,
      user
    });
    return saved;
  }
  async deleteFeedConsumption(id, user = "Operator") {
    const existing = this.feedRepo.findTransactionById ? await this.feedRepo.findTransactionById(id) : (await this.feedRepo.listTransactions()).find((t) => t.id === id) || null;
    if (!existing) throw new Error(`Feed transaction ${id} not found.`);
    const invItem = await this.inventoryRepo.findItemByName(existing.feedType);
    if (invItem) {
      const unitUpper = (invItem.unit || "").toUpperCase();
      const restoreQty = unitUpper === "MAUND" ? Number(existing.maund) : Number(existing.kg);
      await this.recordStockMovement({
        itemId: invItem.id,
        date: existing.date,
        type: "STOCK_IN",
        quantity: restoreQty,
        unitCost: existing.pricePerKg,
        reference: id,
        notes: `Restored stock on delete of feed entry (${existing.group})`,
        user
      });
    }
    await this.feedRepo.deleteTransaction(id);
    await this.auditRepo.log({
      id: `AUDIT_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      action: "DELETE",
      module: "FEED",
      recordId: id,
      oldValues: existing,
      user
    });
  }
  async recordStockMovement(params) {
    const item = await this.inventoryRepo.findItemById(params.itemId);
    if (!item) {
      throw new Error(`Inventory item ${params.itemId} not found.`);
    }
    const qty = Number(params.quantity);
    const signedQuantity = params.type === "STOCK_OUT" || params.type === "WASTAGE" ? -qty : qty;
    const newStock = Math.max(0, item.currentStock + signedQuantity);
    const cost = params.unitCost ?? 0;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const tx = {
      id: `INV_TX_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      itemId: item.id,
      itemName: item.name,
      date: params.date,
      type: params.type,
      quantity: qty,
      signedQuantity,
      unit: item.unit,
      unitCost: cost,
      totalValue: Number((qty * cost).toFixed(2)),
      reference: params.reference,
      notes: params.notes,
      createdAt: now
    };
    const savedTx = await this.inventoryRepo.recordTransaction(tx);
    let updatedUnitCost = item.unitCost != null ? Number(item.unitCost) : 0;
    let updatedTotalValue = item.totalValue != null ? Number(item.totalValue) : Number((item.currentStock * updatedUnitCost).toFixed(2));
    if (params.type === "STOCK_IN") {
      const incomingValue = qty * cost;
      const combinedTotalValue = item.currentStock * updatedUnitCost + incomingValue;
      if (newStock > 0) {
        updatedUnitCost = Number((combinedTotalValue / newStock).toFixed(4));
        updatedTotalValue = Number(combinedTotalValue.toFixed(2));
      } else {
        updatedUnitCost = cost;
        updatedTotalValue = 0;
      }
    } else {
      updatedTotalValue = Number((newStock * updatedUnitCost).toFixed(2));
    }
    const updatedItem = await this.inventoryRepo.saveItem({
      ...item,
      currentStock: Number(newStock.toFixed(2)),
      unitCost: updatedUnitCost,
      totalValue: updatedTotalValue,
      updatedAt: now
    });
    if (updatedItem.currentStock <= updatedItem.minStockThreshold) {
      await this.reminderRepo.saveTask({
        id: `TASK_LOW_STOCK_${updatedItem.id}`,
        title: `Low Stock Alert: ${updatedItem.name} (${updatedItem.currentStock} ${updatedItem.unit} remaining)`,
        sourceModule: "inventory",
        dueDate: params.date,
        dueTime: "08:00",
        status: "Due",
        linkedRecordId: updatedItem.id,
        autoKey: `LOW_STOCK_${updatedItem.id}`,
        createdAt: now
      });
    } else {
      try {
        const existingTask = await this.reminderRepo.findTaskByAutoKey(`LOW_STOCK_${updatedItem.id}`);
        if (existingTask && existingTask.status !== "Completed") {
          await this.reminderRepo.completeTask(existingTask.id);
        }
      } catch (err) {
        console.warn("Could not complete low stock reminder:", err);
      }
    }
    return savedTx;
  }
  async getInventoryStatus() {
    const items = await this.inventoryRepo.listItems();
    return items.map((item) => {
      const daysRemaining = calculateDaysRemaining(
        item.currentStock,
        item.avgDailyConsumption || 0
      );
      const isLowStock = item.currentStock <= item.minStockThreshold;
      return {
        ...item,
        daysRemaining,
        isLowStock
      };
    });
  }
};

// src/domain/services/HealthBreedingService.ts
var HealthBreedingService = class {
  constructor(healthRepo, vaccineRepo, breedingRepo, growthRepo, animalRepo, reminderRepo, auditRepo, inventoryRepo, expenseRepo) {
    this.healthRepo = healthRepo;
    this.vaccineRepo = vaccineRepo;
    this.breedingRepo = breedingRepo;
    this.growthRepo = growthRepo;
    this.animalRepo = animalRepo;
    this.reminderRepo = reminderRepo;
    this.auditRepo = auditRepo;
    this.inventoryRepo = inventoryRepo;
    this.expenseRepo = expenseRepo;
  }
  // ================= HEALTH =================
  async recordHealthCase(data, user = "Operator") {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const healthCase = {
      ...data,
      id: `HEALTH_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      createdAt: now,
      updatedAt: now
    };
    const saved = await this.healthRepo.createCase(healthCase);
    if (saved.medicine) {
      const invItem = await this.inventoryRepo.findItemByName(saved.medicine);
      if (invItem) {
        const qtyToDeduct = parseFloat(saved.dose || "1") || 1;
        const newStock = Math.max(0, invItem.currentStock - qtyToDeduct);
        await this.inventoryRepo.recordTransaction({
          id: `INV_TX_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
          itemId: invItem.id,
          itemName: invItem.name,
          date: saved.date,
          type: "STOCK_OUT",
          quantity: qtyToDeduct,
          signedQuantity: -qtyToDeduct,
          unit: invItem.unit,
          unitCost: 0,
          totalValue: 0,
          reference: saved.id,
          notes: `Used for Health Case ${saved.id} (Animal: ${saved.animalId})`,
          createdAt: now
        });
        await this.inventoryRepo.saveItem({
          ...invItem,
          currentStock: Number(newStock.toFixed(2)),
          updatedAt: now
        });
      }
    }
    if (saved.cost && saved.cost > 0) {
      await this.expenseRepo.createExpense({
        id: `EXP_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        date: saved.date,
        category: "Medicine",
        amount: saved.cost,
        paymentMethod: "Cash",
        reference: saved.id,
        notes: `Vet treatment for ${saved.animalId} - ${saved.problem}`,
        createdAt: now
      });
    }
    await this.auditRepo.log({
      id: `AUDIT_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      timestamp: now,
      action: "CREATE",
      module: "HEALTH",
      recordId: saved.id,
      newValues: saved,
      user
    });
    return saved;
  }
  async updateHealthCase(id, updates, user = "Operator") {
    const current = await this.healthRepo.findCaseById(id);
    if (!current) throw new Error(`Health case ${id} not found.`);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const updated = {
      ...current,
      ...updates,
      updatedAt: now
    };
    const saved = await this.healthRepo.updateCase(updated);
    if (updates.status === "Closed" || updates.status === "Recovered") {
      const task = await this.reminderRepo.findTaskByAutoKey(`TASK_HEALTH_${id}`);
      if (task) {
        await this.reminderRepo.completeTask(task.id);
      }
    }
    await this.auditRepo.log({
      id: `AUDIT_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      timestamp: now,
      action: "UPDATE",
      module: "HEALTH",
      recordId: id,
      oldValues: current,
      newValues: updated,
      user
    });
    return saved;
  }
  // ================= VACCINATION =================
  async recordVaccination(data, user = "Operator") {
    const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const isDue = data.nextDueDate <= today;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const record = {
      ...data,
      id: `VAC_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      status: isDue ? "Due Today" : "Completed",
      createdAt: now
    };
    const saved = await this.vaccineRepo.createRecord(record);
    if (saved.cost && saved.cost > 0) {
      await this.expenseRepo.createExpense({
        id: `EXP_VAC_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        date: saved.lastDate,
        category: "Medicine",
        amount: saved.cost,
        paymentMethod: "Cash",
        reference: saved.id,
        notes: `Vaccination: ${saved.vaccineType} for ${saved.animalId}${saved.product ? ` (${saved.product})` : ""}`,
        createdAt: now
      });
    }
    return saved;
  }
  // ================= BREEDING =================
  async recordBreedingEvent(data, user = "Operator") {
    const isHeatEvent = data.event === "Heat" || data.event === "Natural Heat";
    const isAiOrProtocol = data.event === "Insemination" || data.event === "Protocols";
    const isPregnantEvent = data.event === "Pregnant" || data.status === "Confirmed Pregnant";
    const isInseminationAttempt = !isPregnantEvent && data.event !== "Calving" && data.event !== "Abortion" && data.event !== "Not Pregnant" && data.event !== "Nil" && data.event !== "Dry-off" && (isAiOrProtocol || isHeatEvent || data.event === "Repeat" || data.event === "Repeat Heat" || data.event === "Other");
    let repeatCount = data.repeatCount ?? 0;
    const countsAsInsemination = isAiOrProtocol || isHeatEvent || data.event === "Repeat" || data.event === "Repeat Heat" || data.event === "Other";
    if (countsAsInsemination && data.repeatCount == null) {
      const existingRecs = await this.breedingRepo.listRecords(data.animalId);
      const sorted = [...existingRecs].filter((r) => !r.date || r.date <= data.date).sort((a, b) => (b.date || "").localeCompare(a.date || ""));
      let countSinceLastCalving = 0;
      for (const rec of sorted) {
        if (rec.event === "Calving" || rec.event === "Abortion") break;
        if (["Insemination", "Protocols", "Natural Heat", "Heat", "Repeat", "Repeat Heat", "Other"].includes(rec.event)) {
          countSinceLastCalving++;
        }
      }
      repeatCount = countSinceLastCalving;
    }
    const predictions = calculateBreedingPredictions({
      inseminationDate: isAiOrProtocol || isInseminationAttempt ? data.date : void 0,
      lastHeatDate: isHeatEvent ? data.date : void 0,
      isPregnant: isPregnantEvent
    });
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const status = data.status || (isPregnantEvent ? "Confirmed Pregnant" : isInseminationAttempt ? "Pending / Unconfirmed" : "Completed");
    const expectedCheckDate = isPregnantEvent || data.event === "Calving" || data.event === "Abortion" || data.event === "Not Pregnant" ? void 0 : data.expectedCheckDate || (isInseminationAttempt ? addDays(data.date, 60) : void 0);
    const expectedCalvingDate = isPregnantEvent ? data.expectedCalvingDate || predictions.expectedCalvingDate || addDays(data.date, 283) : void 0;
    const recommendedDryOffDate = isPregnantEvent && expectedCalvingDate ? data.recommendedDryOffDate || addDays(expectedCalvingDate, -60) : void 0;
    const expectedNextHeatDate = data.expectedNextHeatDate || predictions.expectedNextHeatDate;
    const record = {
      ...data,
      id: `BREED_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      expectedCalvingDate,
      recommendedDryOffDate,
      expectedNextHeatDate,
      expectedCheckDate,
      repeatCount,
      status,
      createdAt: now
    };
    const saved = await this.breedingRepo.createRecord(record);
    const targetAnim = await this.animalRepo.findById(data.animalId);
    if (targetAnim) {
      if (isPregnantEvent) {
        await this.animalRepo.update({
          ...targetAnim,
          reproStatus: "Pregnant",
          updatedAt: now
        });
      } else if (data.event === "Repeat" || data.event === "Repeat Heat") {
        await this.animalRepo.update({
          ...targetAnim,
          reproStatus: "Repeat Heat",
          updatedAt: now
        });
      } else if (data.event === "Not Pregnant") {
        await this.animalRepo.update({
          ...targetAnim,
          reproStatus: "Open",
          updatedAt: now
        });
      } else if (isInseminationAttempt) {
        await this.animalRepo.update({
          ...targetAnim,
          reproStatus: "Pending",
          updatedAt: now
        });
      } else if (data.event === "Abortion") {
        const oldRepro = targetAnim.reproStatus;
        await this.animalRepo.update({
          ...targetAnim,
          reproStatus: "Open",
          updatedAt: now
        });
        await this.animalRepo.addStatusHistory({
          id: `HIST_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
          animalId: targetAnim.id,
          changeType: "REPRODUCTIVE",
          oldValue: oldRepro,
          newValue: "Open",
          date: data.date,
          reason: `Abortion / Pregnancy Loss recorded${data.notes ? `: ${data.notes}` : ""}`,
          user,
          createdAt: now
        }).catch(() => {
        });
        try {
          const allTasks = await this.reminderRepo.listTasks();
          const animalBreedIds = new Set(
            (await this.breedingRepo.listRecords(targetAnim.id)).map((r) => r.id)
          );
          for (const t of allTasks) {
            if (t.status !== "Completed" && t.status !== "Cancelled" && (t.linkedRecordId === targetAnim.id || t.linkedRecordId && animalBreedIds.has(t.linkedRecordId)) && (t.id.startsWith("TASK_CALV_") || t.id.startsWith("TASK_DRY_"))) {
              await this.reminderRepo.saveTask({ ...t, status: "Cancelled" });
            }
          }
        } catch {
        }
      } else if (data.event === "Nil") {
        await this.animalRepo.update({
          ...targetAnim,
          reproStatus: "Nil",
          updatedAt: now
        });
      } else if (data.event === "Calving") {
        const oldStage = targetAnim.stage || "Heifer";
        const newLactation = (Number(targetAnim.lactationNumber) || 0) + 1;
        await this.animalRepo.update({
          ...targetAnim,
          stage: "Adult",
          reproStatus: "Milking",
          milkStatus: "Milking",
          lactationNumber: newLactation,
          updatedAt: now
        });
        if (oldStage !== "Adult") {
          await this.animalRepo.addStatusHistory({
            id: `HIST_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
            animalId: targetAnim.id,
            changeType: "STAGE",
            oldValue: oldStage,
            newValue: "Adult",
            date: data.date,
            reason: `Calving recorded (Lactation #${newLactation})`,
            user,
            createdAt: now
          }).catch(() => {
          });
        }
        const label = targetAnim.cowNumber || targetAnim.tag1 || targetAnim.id;
        const autoKey = `CALVING_STAGE_${targetAnim.id}_${data.date}`;
        const existingNotif = await this.reminderRepo.findTaskByAutoKey(autoKey);
        if (!existingNotif) {
          await this.reminderRepo.saveTask({
            id: `TASK_CALV_${targetAnim.id}_${Date.now()}`,
            title: `Calving Update: ${label} (${oldStage} \u2192 Adult \xB7 Lactation #${newLactation})`,
            sourceModule: "breeding",
            dueDate: data.date,
            dueTime: "08:00",
            status: "Due",
            linkedRecordId: targetAnim.id,
            autoKey,
            notes: `Delivery recorded on ${data.date}. Stage: ${oldStage} \u2192 Adult, Milk Status: Milking, Lactation #: ${newLactation}.`,
            createdAt: now
          });
        }
      }
    }
    if (expectedCheckDate) {
      await this.reminderRepo.saveTask({
        id: `TASK_CHECK_${saved.id}`,
        title: `Pregnancy Check Tomorrow: Cow ${data.animalId}`,
        sourceModule: "breeding",
        dueDate: addDays(expectedCheckDate, -1),
        dueTime: "09:00",
        status: "Scheduled",
        linkedRecordId: saved.id,
        notes: `60-day pregnancy check due on ${expectedCheckDate}`,
        createdAt: now
      });
    }
    if (expectedCalvingDate) {
      await this.reminderRepo.saveTask({
        id: `TASK_CALV_${saved.id}`,
        title: `Delivery in 3 Days: Cow ${data.animalId}`,
        sourceModule: "breeding",
        dueDate: addDays(expectedCalvingDate, -3),
        dueTime: "09:00",
        status: "Scheduled",
        linkedRecordId: saved.id,
        notes: `Expected delivery/calving date: ${expectedCalvingDate}`,
        createdAt: now
      });
    }
    if (recommendedDryOffDate) {
      await this.reminderRepo.saveTask({
        id: `TASK_DRY_${saved.id}`,
        title: `Dry-Off Tomorrow: Cow ${data.animalId}`,
        sourceModule: "breeding",
        dueDate: addDays(recommendedDryOffDate, -1),
        dueTime: "09:00",
        status: "Scheduled",
        linkedRecordId: saved.id,
        notes: `Recommended dry-off date: ${recommendedDryOffDate}`,
        createdAt: now
      });
    }
    if (isInseminationAttempt || expectedNextHeatDate) {
      const heatTriggerDate = isInseminationAttempt ? addDays(data.date, 19) : addDays(expectedNextHeatDate, -1);
      if (heatTriggerDate) {
        await this.reminderRepo.saveTask({
          id: `TASK_HEAT_${saved.id}`,
          title: `Heat Check Tomorrow (Day 20): Cow ${data.animalId}`,
          sourceModule: "breeding",
          dueDate: heatTriggerDate,
          dueTime: "09:00",
          status: "Scheduled",
          linkedRecordId: saved.id,
          notes: `20-day heat check due on ${addDays(heatTriggerDate, 1)}`,
          createdAt: now
        });
      }
    }
    return saved;
  }
  // ================= CALVING & GROWTH =================
  async recordCalvingWorkflow(params) {
    const user = params.user || "Operator";
    const now = (/* @__PURE__ */ new Date()).toISOString();
    await this.recordBreedingEvent(
      {
        animalId: params.damId,
        date: params.calvingDate,
        event: "Calving",
        actualCalvingDate: params.calvingDate,
        status: "Completed",
        notes: `Calved ${params.calfSex} calf ${params.calfId}. Weight: ${params.birthWeight ?? "N/A"} kg`
      },
      user
    );
    const dam = await this.animalRepo.findById(params.damId);
    if (dam) {
      await this.animalRepo.update({
        ...dam,
        stage: "Adult",
        reproStatus: "Milking",
        milkStatus: "Milking",
        lactationNumber: Number(dam.lactationNumber) > 0 ? Number(dam.lactationNumber) : 1,
        updatedAt: now
      });
      await this.animalRepo.addStatusHistory({
        id: `HIST_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        animalId: params.damId,
        changeType: "REPRODUCTIVE",
        oldValue: dam.reproStatus,
        newValue: "Milking",
        date: params.calvingDate,
        reason: `Calved ${params.calfSex} calf ${params.calfId}`,
        user,
        createdAt: now
      }).catch(() => {
      });
    }
    await this.animalRepo.create({
      id: params.calfId,
      cowNumber: params.calfId,
      tag1: params.calfId,
      origin: "Farm Born",
      sex: params.calfSex,
      dob: params.calvingDate,
      breed: params.calfBreed,
      group: "Calf",
      // Automatically assigned to 'Calf' group (auto-created if missing)
      stage: params.calfSex === "Male" ? "Male" : "Calf",
      reproStatus: params.calfSex === "Male" ? "N/A" : "Pending",
      milkStatus: params.calfSex === "Male" ? "N/A" : "Not Milking",
      status: "Active",
      lactationNumber: 0,
      damId: params.damId,
      sireId: params.sireId,
      birthWeight: params.birthWeight,
      notes: params.notes || `Born from dam ${params.damId}`,
      createdAt: now,
      updatedAt: now
    });
    await this.animalRepo.addIdentifier({
      id: `${params.calfId}_PRIMARY`,
      animalId: params.calfId,
      type: "COW_NUMBER",
      value: params.calfId
    }).catch(() => {
    });
    if (params.birthWeight && params.birthWeight > 0) {
      await this.growthRepo.createMeasurement({
        id: `GROWTH_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        animalId: params.calfId,
        date: params.calvingDate,
        weightKg: params.birthWeight,
        ageDaysAtWeighing: 0,
        notes: "Birth Weight",
        createdAt: now
      });
    }
  }
  async recordGrowthMeasurement(params) {
    const animal = await this.animalRepo.findById(params.animalId);
    if (!animal) throw new Error(`Animal ${params.animalId} not found.`);
    const dob = /* @__PURE__ */ new Date(animal.dob + "T00:00:00");
    const weighDate = /* @__PURE__ */ new Date(params.date + "T00:00:00");
    const ageDays = Math.max(0, Math.floor((weighDate.getTime() - dob.getTime()) / (1e3 * 60 * 60 * 24)));
    const existing = await this.growthRepo.listByAnimal(params.animalId);
    let adg;
    if (existing.length > 0) {
      const prev = existing[existing.length - 1];
      const prevDate = /* @__PURE__ */ new Date(prev.date + "T00:00:00");
      const daysDiff = (weighDate.getTime() - prevDate.getTime()) / (1e3 * 60 * 60 * 24);
      if (daysDiff > 0) {
        adg = Number(((params.weightKg - prev.weightKg) / daysDiff).toFixed(3));
      }
    }
    const measurement = {
      id: `GROWTH_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      animalId: params.animalId,
      date: params.date,
      weightKg: Number(params.weightKg),
      ageDaysAtWeighing: ageDays,
      averageDailyGain: adg,
      notes: params.notes,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    return this.growthRepo.createMeasurement(measurement);
  }
};

// src/domain/services/SalesInvoiceService.ts
var SalesInvoiceService = class {
  constructor(deliveryRepo, paymentRepo, customerRepo, workerRepo, expenseRepo, reminderRepo, auditRepo) {
    this.deliveryRepo = deliveryRepo;
    this.paymentRepo = paymentRepo;
    this.customerRepo = customerRepo;
    this.workerRepo = workerRepo;
    this.expenseRepo = expenseRepo;
    this.reminderRepo = reminderRepo;
    this.auditRepo = auditRepo;
  }
  // ================= DELIVERIES & INVOICES =================
  async createInvoice(params) {
    const totalAmount = Number((params.litres * params.ratePerL).toFixed(2));
    const paidAmount = Number(params.initialPaidAmount || 0);
    const dueDate = addDays(params.date, params.paymentTermsDays);
    const balanceCalc = calculateInvoiceBalance(totalAmount, paidAmount, dueDate);
    const invoiceNumber = `INV-${Date.now()}-${Math.floor(1e3 + Math.random() * 9e3)}`;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const invoice = {
      id: `INV_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      invoiceNumber,
      customerId: params.customerId,
      customerName: params.customerName,
      receiverName: params.receiverName,
      date: params.date,
      time: params.time,
      litres: Number(params.litres),
      fatPercent: params.fatPercent != null ? Number(params.fatPercent) : void 0,
      snfPercent: params.snfPercent != null ? Number(params.snfPercent) : void 0,
      ratePerL: Number(params.ratePerL),
      totalAmount,
      paymentTerms: `${params.paymentTermsDays} days`,
      dueDate,
      paidAmount,
      remainingBalance: balanceCalc.remainingBalance,
      status: balanceCalc.status,
      notes: params.notes,
      createdAt: now,
      updatedAt: now
    };
    const saved = await this.deliveryRepo.saveInvoice(invoice);
    if (paidAmount > 0) {
      await this.paymentRepo.createPayment({
        id: `PAY_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        invoiceId: saved.id,
        customerId: saved.customerId,
        date: params.date,
        amount: paidAmount,
        method: "Cash",
        notes: "Initial payment upon delivery",
        createdAt: now
      });
    }
    if (balanceCalc.remainingBalance > 0 || saved.totalAmount === 0) {
      if (paidAmount <= 0 && params.paymentTermsDays > 0) {
        await this.reminderRepo.saveTask({
          id: `TASK_PAY_${saved.id}`,
          title: `Collect Payment: ${saved.customerName}`,
          sourceModule: "deliveries",
          dueDate,
          dueTime: "10:00",
          status: "Scheduled",
          linkedRecordId: saved.id,
          createdAt: now
        });
      }
    }
    await this.auditRepo.log({
      id: `AUDIT_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      timestamp: now,
      action: "CREATE",
      module: "INVOICE",
      recordId: saved.id,
      newValues: saved,
      user: params.user || "Operator"
    });
    return saved;
  }
  async recordPayment(params) {
    const invoice = await this.deliveryRepo.findById(params.invoiceId);
    if (!invoice) throw new Error(`Invoice ${params.invoiceId} not found.`);
    const roundedPayment = Math.round(Number(params.amount) * 100) / 100;
    const roundedBalance = Math.round(Number(invoice.remainingBalance) * 100) / 100;
    if (roundedPayment <= 0) {
      throw new Error("Payment amount must be greater than zero.");
    }
    if (roundedPayment > roundedBalance) {
      throw new Error(
        `Payment amount (${roundedPayment}) exceeds remaining balance (${roundedBalance}).`
      );
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const payment = {
      id: `PAY_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      invoiceId: invoice.id,
      customerId: invoice.customerId,
      date: params.date,
      amount: Number(params.amount),
      method: params.method,
      reference: params.reference,
      notes: params.notes,
      createdAt: now
    };
    const savedPayment = await this.paymentRepo.createPayment(payment);
    const newPaidAmount = Number((invoice.paidAmount + payment.amount).toFixed(2));
    const balanceCalc = calculateInvoiceBalance(invoice.totalAmount, newPaidAmount, invoice.dueDate);
    await this.deliveryRepo.saveInvoice({
      ...invoice,
      paidAmount: newPaidAmount,
      remainingBalance: balanceCalc.remainingBalance,
      status: balanceCalc.status,
      updatedAt: now
    });
    if (balanceCalc.remainingBalance <= 0) {
      const task = await this.reminderRepo.findTaskByAutoKey(`TASK_PAY_${invoice.id}`);
      if (task) {
        await this.reminderRepo.completeTask(task.id);
      }
    }
    await this.auditRepo.log({
      id: `AUDIT_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      timestamp: now,
      action: "CREATE",
      module: "PAYMENT",
      recordId: savedPayment.id,
      newValues: savedPayment,
      user: params.user || "Operator"
    });
    return savedPayment;
  }
  async settlePendingInvoices(params) {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const batchTag = `SETTLED_${Date.now()}_${params.date}`;
    const settled = [];
    for (const item of params.items) {
      const invoice = await this.deliveryRepo.findById(item.invoiceId);
      if (!invoice) continue;
      const rate = Number(item.ratePerL) || invoice.ratePerL || 0;
      if (rate <= 0) {
        throw new Error(`Please enter a valid Rate/L for ${invoice.date} (${invoice.customerName}).`);
      }
      const newTotal = Number((Number(invoice.litres) * rate).toFixed(2));
      const deltaToPay = Math.max(0, Number((newTotal - Number(invoice.paidAmount || 0)).toFixed(2)));
      if (deltaToPay > 0) {
        await this.paymentRepo.createPayment({
          id: `PAY_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
          invoiceId: invoice.id,
          customerId: invoice.customerId,
          date: params.date,
          amount: deltaToPay,
          method: params.method || "Cash",
          notes: params.notes || `Batch settlement (${params.date})`,
          createdAt: now
        });
      }
      const updatedInv = {
        ...invoice,
        ratePerL: rate,
        totalAmount: newTotal,
        paidAmount: newTotal,
        remainingBalance: 0,
        status: "Paid",
        notes: invoice.notes ? `${invoice.notes} | ${batchTag}` : batchTag,
        updatedAt: now
      };
      const saved = await this.deliveryRepo.saveInvoice(updatedInv);
      settled.push(saved);
      try {
        const task = await this.reminderRepo.findTaskByAutoKey(`TASK_PAY_${invoice.id}`);
        if (task) {
          await this.reminderRepo.completeTask(task.id);
        }
      } catch {
      }
    }
    return settled;
  }
  // ================= WORKERS & ADVANCES =================
  async recordWorkerTransaction(params) {
    const worker = await this.workerRepo.findWorkerById(params.workerId);
    if (!worker) throw new Error(`Worker ${params.workerId} not found.`);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const tx = {
      id: `WTX_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      workerId: worker.id,
      workerName: worker.name,
      date: params.date,
      type: params.type,
      amount: Number(params.amount),
      notes: params.notes,
      createdAt: now
    };
    const saved = await this.workerRepo.createTransaction(tx);
    if (params.type === "Salary Payment" || params.type === "Advance") {
      await this.expenseRepo.createExpense({
        id: `EXP_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        date: params.date,
        category: "Labour",
        amount: params.amount,
        vendor: worker.name,
        paymentMethod: "Cash",
        reference: tx.id,
        notes: `${params.type} for ${worker.name}`,
        createdAt: now
      });
    }
    return saved;
  }
  async getWorkerLedger(workerId) {
    const worker = await this.workerRepo.findWorkerById(workerId);
    if (!worker) throw new Error(`Worker ${workerId} not found.`);
    const transactions = await this.workerRepo.listTransactions(workerId);
    let totalAdvance = 0;
    let totalSalaryPaid = 0;
    let totalDeductions = 0;
    let totalBonuses = 0;
    for (const tx of transactions) {
      if (tx.type === "Advance") totalAdvance += tx.amount;
      if (tx.type === "Salary Payment") totalSalaryPaid += tx.amount;
      if (tx.type === "Deduction") totalDeductions += tx.amount;
      if (tx.type === "Bonus") totalBonuses += tx.amount;
    }
    const outstandingAdvance = Math.max(0, totalAdvance - totalDeductions);
    return {
      worker,
      transactions,
      summary: {
        totalAdvance,
        totalSalaryPaid,
        totalDeductions,
        totalBonuses,
        outstandingAdvance
      }
    };
  }
  // ================= EXPENSES =================
  async recordExpense(data, user = "Operator") {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const expense = {
      ...data,
      id: `EXP_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      createdAt: now
    };
    const saved = await this.expenseRepo.createExpense(expense);
    await this.auditRepo.log({
      id: `AUDIT_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      timestamp: now,
      action: "CREATE",
      module: "EXPENSE",
      recordId: saved.id,
      newValues: saved,
      user
    });
    return saved;
  }
};

// src/domain/services/ReminderService.ts
var ReminderService = class {
  constructor(reminderRepo, milkRepo, inventoryRepo, deliveryRepo, vaccineRepo, breedingRepo, healthRepo, settingsRepo, animalRepo) {
    this.reminderRepo = reminderRepo;
    this.milkRepo = milkRepo;
    this.inventoryRepo = inventoryRepo;
    this.deliveryRepo = deliveryRepo;
    this.vaccineRepo = vaccineRepo;
    this.breedingRepo = breedingRepo;
    this.healthRepo = healthRepo;
    this.settingsRepo = settingsRepo;
    this.animalRepo = animalRepo;
  }
  /**
   * Safe evaluation on application startup.
   * Evaluates due/overdue status of tasks and checks for operational gaps
   * (e.g. missing daily milk, low inventory, overdue invoices).
   * Does NOT alter historical facts.
   */
  getLocalDateStr(d = /* @__PURE__ */ new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  getLocalTimeStr(d = /* @__PURE__ */ new Date()) {
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }
  async syncTaskStatuses(currentDate, currentTime) {
    const now = /* @__PURE__ */ new Date();
    const localDate = currentDate || this.getLocalDateStr(now);
    const localTime = currentTime || this.getLocalTimeStr(now);
    const tasks = await this.reminderRepo.listTasks();
    for (const t of tasks) {
      if (t.status === "Completed" || t.status === "Cancelled") continue;
      const dueTime = t.dueTime || "09:00";
      let newStatus = t.status;
      if (t.dueDate < localDate) {
        newStatus = "Overdue";
      } else if (t.dueDate === localDate) {
        newStatus = dueTime <= localTime ? "Due" : "Scheduled";
      } else {
        newStatus = "Scheduled";
      }
      if (newStatus !== t.status) {
        await this.reminderRepo.saveTask({ ...t, status: newStatus });
      }
    }
  }
  async runStartupEvaluation(currentDate = this.getLocalDateStr()) {
    const tasks = await this.reminderRepo.listTasks();
    const currentTime = this.getLocalTimeStr();
    for (const t of tasks) {
      if (t.sourceModule === "health" || t.sourceModule === "vaccination" || t.id.startsWith("TASK_HEALTH_") || t.id.startsWith("TASK_VAC_")) {
        await this.reminderRepo.deleteTask?.(t.id).catch(() => {
        });
      }
    }
    if (this.animalRepo) {
      const activeAnimals = await this.animalRepo.listAll({ status: "Active" });
      const curDateObj = /* @__PURE__ */ new Date(currentDate + "T00:00:00Z");
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      for (const a of activeAnimals) {
        if (a.sex !== "Female" || !a.dob) continue;
        const dobDate = /* @__PURE__ */ new Date(a.dob + "T00:00:00Z");
        if (isNaN(dobDate.getTime())) continue;
        const ageMonths = (curDateObj.getUTCFullYear() - dobDate.getUTCFullYear()) * 12 + (curDateObj.getUTCMonth() - dobDate.getUTCMonth()) - (curDateObj.getUTCDate() < dobDate.getUTCDate() ? 1 : 0);
        if (a.stage === "Calf" && ageMonths >= 12 && ageMonths < 24) {
          const nextGroup = a.group === "Calf" || a.group === "Calves" ? "Heifer" : a.group;
          await this.animalRepo.update({
            ...a,
            stage: "Heifer",
            group: nextGroup,
            updatedAt: nowIso
          });
          await this.animalRepo.addStatusHistory({
            id: `HIST_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
            animalId: a.id,
            changeType: "STAGE",
            oldValue: "Calf",
            newValue: "Heifer",
            date: currentDate,
            reason: `Auto-promoted at ${ageMonths} months of age`,
            user: "System",
            createdAt: nowIso
          }).catch(() => {
          });
          const autoKey = `STAGE_HEIFER_${a.id}`;
          const existing = await this.reminderRepo.findTaskByAutoKey(autoKey);
          if (!existing) {
            const label = a.cowNumber || a.tag1 || a.id;
            await this.reminderRepo.saveTask({
              id: `TASK_STAGE_${a.id}_${Date.now()}`,
              title: `Stage Updated: ${label} (Calf \u2192 Heifer)`,
              sourceModule: "breeding",
              dueDate: currentDate,
              dueTime: "09:00",
              status: "Due",
              linkedRecordId: a.id,
              autoKey,
              notes: `${label} reached ${ageMonths} months (DOB: ${a.dob}) and automatically moved from Calf to Heifer.`,
              createdAt: nowIso
            });
          }
        } else if ((a.stage === "Calf" || a.stage === "Heifer") && ageMonths >= 24) {
          const oldStage = a.stage;
          const isJuvenileGroup = ["Calf", "Calves", "Heifer", "Heifers"].includes(a.group);
          const nextGroup = isJuvenileGroup ? a.milkStatus === "Milking" ? "High" : "Dry" : a.group;
          const nextRepro = a.reproStatus === "Pending" ? "Open" : a.reproStatus;
          await this.animalRepo.update({
            ...a,
            stage: "Adult",
            group: nextGroup,
            reproStatus: nextRepro,
            updatedAt: nowIso
          });
          await this.animalRepo.addStatusHistory({
            id: `HIST_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
            animalId: a.id,
            changeType: "STAGE",
            oldValue: oldStage,
            newValue: "Adult",
            date: currentDate,
            reason: `Auto-promoted to Adult at ${ageMonths} months of age`,
            user: "System",
            createdAt: nowIso
          }).catch(() => {
          });
          const autoKey = `STAGE_ADULT_${a.id}`;
          const existing = await this.reminderRepo.findTaskByAutoKey(autoKey);
          if (!existing) {
            const label = a.cowNumber || a.tag1 || a.id;
            await this.reminderRepo.saveTask({
              id: `TASK_STAGE_ADULT_${a.id}_${Date.now()}`,
              title: `Stage Updated: ${label} (${oldStage} \u2192 Adult)`,
              sourceModule: "breeding",
              dueDate: currentDate,
              dueTime: "09:00",
              status: "Due",
              linkedRecordId: a.id,
              autoKey,
              notes: `${label} reached ${ageMonths} months (DOB: ${a.dob}) and automatically moved from ${oldStage} to Adult.`,
              createdAt: nowIso
            });
          }
        }
      }
    }
    try {
      const breedRecs = await this.breedingRepo.listRecords();
      for (const b of breedRecs) {
        if (b.expectedCheckDate && b.status !== "Confirmed Pregnant" && b.status !== "Completed") {
          const remindDate = addDays(b.expectedCheckDate, -1);
          if (remindDate && remindDate >= currentDate) {
            const autoKey = `BREED_CHECK_${b.id}`;
            const existing = await this.reminderRepo.findTaskByAutoKey(autoKey);
            if (!existing) {
              await this.reminderRepo.saveTask({
                id: `TASK_CHECK_${b.id}`,
                title: `Pregnancy Check Tomorrow: Cow ${b.animalId}`,
                sourceModule: "breeding",
                dueDate: remindDate,
                dueTime: "09:00",
                status: remindDate === currentDate && currentTime >= "09:00" ? "Due" : "Scheduled",
                linkedRecordId: b.id,
                autoKey,
                notes: `60-day pregnancy check due on ${b.expectedCheckDate}`,
                createdAt: (/* @__PURE__ */ new Date()).toISOString()
              });
            }
          }
        }
        if (b.expectedCalvingDate && b.expectedCalvingDate >= currentDate && b.status !== "Completed") {
          const remindDate = addDays(b.expectedCalvingDate, -3);
          const autoKey = `BREED_CALV_${b.id}`;
          const existing = await this.reminderRepo.findTaskByAutoKey(autoKey);
          if (!existing && remindDate) {
            await this.reminderRepo.saveTask({
              id: `TASK_CALV_${b.id}`,
              title: `Delivery in 3 Days: Cow ${b.animalId}`,
              sourceModule: "breeding",
              dueDate: remindDate,
              dueTime: "09:00",
              status: remindDate < currentDate || remindDate === currentDate && currentTime >= "09:00" ? "Due" : "Scheduled",
              linkedRecordId: b.id,
              autoKey,
              notes: `Expected delivery/calving date: ${b.expectedCalvingDate}`,
              createdAt: (/* @__PURE__ */ new Date()).toISOString()
            });
          }
        }
        if (b.recommendedDryOffDate && b.recommendedDryOffDate >= currentDate && b.status !== "Completed") {
          const remindDate = addDays(b.recommendedDryOffDate, -1);
          const autoKey = `BREED_DRY_${b.id}`;
          const existing = await this.reminderRepo.findTaskByAutoKey(autoKey);
          if (!existing && remindDate) {
            await this.reminderRepo.saveTask({
              id: `TASK_DRY_${b.id}`,
              title: `Dry-Off Tomorrow: Cow ${b.animalId}`,
              sourceModule: "breeding",
              dueDate: remindDate,
              dueTime: "09:00",
              status: remindDate < currentDate || remindDate === currentDate && currentTime >= "09:00" ? "Due" : "Scheduled",
              linkedRecordId: b.id,
              autoKey,
              notes: `Recommended dry-off date: ${b.recommendedDryOffDate}`,
              createdAt: (/* @__PURE__ */ new Date()).toISOString()
            });
          }
        }
        if (b.expectedNextHeatDate && b.expectedNextHeatDate >= currentDate) {
          const remindDate = b.date ? addDays(b.date, 19) : addDays(b.expectedNextHeatDate, -1);
          const autoKey = `BREED_HEAT_${b.id}`;
          const existing = await this.reminderRepo.findTaskByAutoKey(autoKey);
          if (!existing && remindDate) {
            await this.reminderRepo.saveTask({
              id: `TASK_HEAT_${b.id}`,
              title: `Heat Check Tomorrow (Day 20): Cow ${b.animalId}`,
              sourceModule: "breeding",
              dueDate: remindDate,
              dueTime: "09:00",
              status: remindDate < currentDate || remindDate === currentDate && currentTime >= "09:00" ? "Due" : "Scheduled",
              linkedRecordId: b.id,
              autoKey,
              notes: `20-day heat check due on ${addDays(remindDate, 1)}`,
              createdAt: (/* @__PURE__ */ new Date()).toISOString()
            });
          }
        }
      }
    } catch {
    }
    await this.syncTaskStatuses(currentDate, currentTime);
    for (const t of tasks) {
      if (t.autoKey?.startsWith("DAILY_MILK_") || t.sourceModule === "milk" && t.title?.includes("Milking Shift")) {
        await this.reminderRepo.deleteTask(t.id).catch(() => {
        });
      }
    }
    const invItems = await this.inventoryRepo.listItems();
    for (const item of invItems) {
      if (item.currentStock <= item.minStockThreshold) {
        const autoKey = `LOW_STOCK_${item.id}`;
        const existingTask = await this.reminderRepo.findTaskByAutoKey(autoKey);
        if (!existingTask) {
          await this.reminderRepo.saveTask({
            id: `TASK_STOCK_${item.id}`,
            title: `Low Stock: ${item.name} (${item.currentStock} ${item.unit} left)`,
            sourceModule: "inventory",
            dueDate: currentDate,
            dueTime: "08:00",
            status: "Due",
            autoKey,
            linkedRecordId: item.id,
            createdAt: (/* @__PURE__ */ new Date()).toISOString()
          });
        }
      }
    }
    const invoices = await this.deliveryRepo.listInvoices();
    for (const inv of invoices) {
      if (inv.remainingBalance > 0 && inv.dueDate < currentDate) {
        const autoKey = `OVERDUE_INV_${inv.id}`;
        const existingTask = await this.reminderRepo.findTaskByAutoKey(autoKey);
        if (!existingTask) {
          await this.reminderRepo.saveTask({
            id: `TASK_INV_${inv.id}`,
            title: `Payment Overdue: ${inv.customerName} (${inv.remainingBalance})`,
            sourceModule: "deliveries",
            dueDate: inv.dueDate,
            dueTime: "10:00",
            status: "Overdue",
            autoKey,
            linkedRecordId: inv.id,
            createdAt: (/* @__PURE__ */ new Date()).toISOString()
          });
        }
      }
    }
  }
  async getNotificationCenterSummary(currentDate = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)) {
    const tasks = await this.reminderRepo.listTasks();
    const activeTasks = tasks.filter((t) => t.status !== "Completed" && t.status !== "Cancelled");
    const overdue = activeTasks.filter((t) => t.status === "Overdue");
    const dueToday = activeTasks.filter((t) => t.dueDate === currentDate && t.status !== "Overdue");
    const dueSoon = activeTasks.filter((t) => t.dueDate > currentDate);
    return {
      totalPending: activeTasks.length,
      overdue,
      dueToday,
      dueSoon,
      byModule: {
        milk: activeTasks.filter((t) => t.sourceModule === "milk"),
        feed: activeTasks.filter((t) => t.sourceModule === "feed"),
        inventory: activeTasks.filter((t) => t.sourceModule === "inventory"),
        health: activeTasks.filter((t) => t.sourceModule === "health"),
        vaccination: activeTasks.filter((t) => t.sourceModule === "vaccination"),
        breeding: activeTasks.filter((t) => t.sourceModule === "breeding"),
        deliveries: activeTasks.filter((t) => t.sourceModule === "deliveries"),
        workers: activeTasks.filter((t) => t.sourceModule === "workers")
      }
    };
  }
};

// src/domain/services/ReportService.ts
var ReportService = class {
  constructor(milkRepo, feedRepo, deliveryRepo, paymentRepo, expenseRepo, animalRepo, workerRepo) {
    this.milkRepo = milkRepo;
    this.feedRepo = feedRepo;
    this.deliveryRepo = deliveryRepo;
    this.paymentRepo = paymentRepo;
    this.expenseRepo = expenseRepo;
    this.animalRepo = animalRepo;
    this.workerRepo = workerRepo;
  }
  async generateFinancialReport(fromDate, toDate) {
    const milkTotals = await this.milkRepo.listDailyTotals(fromDate, toDate);
    const feedTxs = await this.feedRepo.listTransactions(fromDate, toDate);
    const invoices = await this.deliveryRepo.listInvoices({ fromDate, toDate });
    const payments = await this.paymentRepo.listAll(fromDate, toDate);
    const expenses = await this.expenseRepo.listExpenses({ fromDate, toDate });
    const allAnimals = await this.animalRepo.listAll({ status: "Sold" });
    const soldInPeriod = allAnimals.filter((a) => {
      const sDate = a.saleDate ? a.saleDate.slice(0, 10) : "";
      return sDate && sDate >= fromDate && sDate <= toDate;
    });
    const totalAnimalSalesRevenue = soldInPeriod.reduce((s, a) => s + (a.salePrice || 0), 0);
    const totalMilkLitres = milkTotals.reduce((s, m) => s + m.totalLitres, 0);
    const totalMilkSales = invoices.reduce((s, i) => s + i.totalAmount, 0);
    const totalMilkDeliveredLitres = invoices.reduce((s, i) => s + i.litres, 0);
    const totalCashReceived = payments.reduce((s, p) => s + p.amount, 0);
    const totalFeedCost = feedTxs.reduce((s, f) => s + f.totalCost, 0);
    let totalWorkerSalaries = 0;
    if (this.workerRepo) {
      try {
        const workerTxs = await this.workerRepo.listTransactions();
        const periodTxs = workerTxs.filter((t) => {
          const tDate = t.date ? t.date.slice(0, 10) : "";
          return tDate >= fromDate && tDate <= toDate && (t.type === "Salary Payment" || t.type === "Advance");
        });
        totalWorkerSalaries = periodTxs.reduce((s, t) => s + (t.amount || 0), 0);
      } catch (err) {
        console.warn("Could not fetch worker transactions for financial report:", err);
      }
    }
    const nonFeedExpenses = expenses.filter((e) => e.category !== "Feed");
    const feedCategoryExpenses = expenses.filter((e) => e.category === "Feed");
    const totalNonFeedExpenses = nonFeedExpenses.reduce((s, e) => s + e.amount, 0);
    const totalFeedBills = feedCategoryExpenses.reduce((s, e) => s + e.amount, 0);
    const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
    const effectiveFeedCost = totalFeedCost > 0 ? totalFeedCost : totalFeedBills;
    const totalIncome = Number((totalMilkSales + totalAnimalSalesRevenue).toFixed(2));
    const totalCosts = Number((effectiveFeedCost + totalNonFeedExpenses + totalWorkerSalaries).toFixed(2));
    const netProfitOrLoss = Number((totalIncome - totalCosts).toFixed(2));
    const reconciliation = reconcileMilkSales(totalMilkLitres, totalMilkDeliveredLitres);
    const expensesByCategory = {};
    for (const e of expenses) {
      expensesByCategory[e.category] = (expensesByCategory[e.category] || 0) + e.amount;
    }
    if (totalWorkerSalaries > 0 && !expensesByCategory["Labour"]) {
      expensesByCategory["Labour"] = totalWorkerSalaries;
    }
    const dailyMilkMap = {};
    for (const m of milkTotals) {
      dailyMilkMap[m.date] = (dailyMilkMap[m.date] || 0) + m.totalLitres;
    }
    const dailyTrend = Object.entries(dailyMilkMap).map(([date, litres]) => ({ date, litres: Number(litres.toFixed(1)) })).sort((a, b) => a.date.localeCompare(b.date));
    return {
      period: { fromDate, toDate },
      kpis: {
        totalMilkLitres: Number(totalMilkLitres.toFixed(1)),
        totalMilkDeliveredLitres: Number(totalMilkDeliveredLitres.toFixed(1)),
        totalMilkSales: Number(totalMilkSales.toFixed(2)),
        totalAnimalSalesRevenue: Number(totalAnimalSalesRevenue.toFixed(2)),
        totalIncome,
        totalCashReceived: Number(totalCashReceived.toFixed(2)),
        totalFeedCost: Number(effectiveFeedCost.toFixed(2)),
        totalWorkerSalaries: Number(totalWorkerSalaries.toFixed(2)),
        totalExpenses: Number(totalExpenses.toFixed(2)),
        totalCosts,
        netProfitOrLoss
      },
      soldAnimals: soldInPeriod.map((a) => ({
        id: a.id,
        saleDate: a.saleDate,
        salePrice: a.salePrice,
        buyer: a.buyer,
        breed: a.breed
      })),
      reconciliation,
      expensesByCategory,
      dailyTrend
    };
  }
  async getHerdStatistics() {
    const animals = await this.animalRepo.listAll();
    const active = animals.filter((a) => a.status === "Active");
    const females = active.filter((a) => a.sex === "Female");
    const males = active.filter((a) => a.sex === "Male");
    const milking = females.filter((a) => a.milkStatus === "Milking");
    const dry = females.filter((a) => a.milkStatus === "Dry");
    const pregnant = females.filter((a) => a.reproStatus === "Pregnant");
    const heifers = females.filter((a) => a.stage === "Heifer");
    const calves = active.filter((a) => a.stage === "Calf");
    return {
      totalActive: active.length,
      femalesCount: females.length,
      malesCount: males.length,
      milkingCount: milking.length,
      dryCount: dry.length,
      pregnantCount: pregnant.length,
      heifersCount: heifers.length,
      calvesCount: calves.length
    };
  }
};

// src/domain/services/AuditBackupService.ts
var AuditBackupService = class {
  constructor(animalRepo, milkRepo, feedRepo, inventoryRepo, healthRepo, vaccineRepo, breedingRepo, growthRepo, customerRepo, deliveryRepo, paymentRepo, workerRepo, expenseRepo, reminderRepo, settingsRepo, auditRepo) {
    this.animalRepo = animalRepo;
    this.milkRepo = milkRepo;
    this.feedRepo = feedRepo;
    this.inventoryRepo = inventoryRepo;
    this.healthRepo = healthRepo;
    this.vaccineRepo = vaccineRepo;
    this.breedingRepo = breedingRepo;
    this.growthRepo = growthRepo;
    this.customerRepo = customerRepo;
    this.deliveryRepo = deliveryRepo;
    this.paymentRepo = paymentRepo;
    this.workerRepo = workerRepo;
    this.expenseRepo = expenseRepo;
    this.reminderRepo = reminderRepo;
    this.settingsRepo = settingsRepo;
    this.auditRepo = auditRepo;
  }
  async generateFullBackup() {
    const animals = await this.animalRepo.listAll();
    const groups = await this.settingsRepo.getGroups();
    const settings = await this.settingsRepo.getSettings();
    const shifts = await this.milkRepo.getShifts();
    const milkDailyTotals = await this.milkRepo.listDailyTotals();
    const milkIndividualDaily = await this.milkRepo.listIndividualDaily();
    const milkAllocations = await this.milkRepo.listAllocations?.() || [];
    const milkTotals = await this.milkRepo.listTotalEntries();
    const milkIndividuals = await this.milkRepo.listIndividualEntries();
    const feedTxs = await this.feedRepo.listTransactions();
    const invItems = await this.inventoryRepo.listItems();
    const invTxs = await this.inventoryRepo.listTransactions();
    const healthCases = await this.healthRepo.listCases();
    const vaccinations = await this.vaccineRepo.listRecords();
    const breeding = await this.breedingRepo.listRecords();
    const growthMeasurements = await this.growthRepo.listByAnimal();
    const customers = await this.customerRepo.listAll();
    const invoices = await this.deliveryRepo.listInvoices();
    const payments = await this.paymentRepo.listAll();
    const workers = await this.workerRepo.listWorkers();
    const workerTxs = await this.workerRepo.listTransactions();
    const expenses = await this.expenseRepo.listExpenses();
    const reminders = await this.reminderRepo.listTasks();
    return {
      formatVersion: "1.0",
      schemaVersion: 9,
      exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
      appVersion: "1.0.0",
      data: {
        animals,
        groups,
        shifts,
        milkDailyTotals,
        milkIndividualDaily,
        milkAllocations,
        milkTotals,
        milkIndividuals,
        feedTransactions: feedTxs,
        inventoryItems: invItems,
        inventoryTransactions: invTxs,
        healthCases,
        vaccinations,
        breedingRecords: breeding,
        growthMeasurements,
        customers,
        invoices,
        payments,
        workers,
        workerTransactions: workerTxs,
        expenses,
        reminders,
        settings
      }
    };
  }
  async generateDeltaBackup(since) {
    const full = await this.generateFullBackup();
    if (!since) return full;
    const sinceMs = Date.parse(since);
    const effectiveSince = isNaN(sinceMs) ? since : new Date(sinceMs - 12e4).toISOString();
    const isAfter = (item) => String(item?.updatedAt || item?.createdAt || "") > effectiveSince;
    const d = full.data;
    const db = this.animalRepo.db;
    let deletions = [];
    try {
      if (db?.all) {
        deletions = db.all(
          "SELECT entity_type AS entityType, entity_id AS entityId, deleted_at AS deletedAt FROM sync_deletions WHERE deleted_at > ?",
          [effectiveSince]
        );
      }
    } catch {
    }
    return {
      ...full,
      data: {
        animals: d.animals.filter(isAfter),
        groups: d.groups,
        shifts: d.shifts,
        milkDailyTotals: d.milkDailyTotals.filter(isAfter),
        milkIndividualDaily: d.milkIndividualDaily.filter(isAfter),
        milkAllocations: (d.milkAllocations || []).filter(isAfter),
        milkTotals: d.milkTotals.filter(isAfter),
        milkIndividuals: d.milkIndividuals.filter(isAfter),
        feedTransactions: d.feedTransactions.filter(isAfter),
        inventoryItems: d.inventoryItems.filter(isAfter),
        inventoryTransactions: d.inventoryTransactions.filter(isAfter),
        healthCases: d.healthCases.filter(isAfter),
        vaccinations: d.vaccinations.filter(isAfter),
        breedingRecords: d.breedingRecords.filter(isAfter),
        growthMeasurements: d.growthMeasurements.filter(isAfter),
        customers: d.customers.filter(isAfter),
        invoices: d.invoices.filter(isAfter),
        payments: d.payments.filter(isAfter),
        workers: d.workers.filter(isAfter),
        workerTransactions: d.workerTransactions.filter(isAfter),
        expenses: d.expenses.filter(isAfter),
        reminders: d.reminders.filter(isAfter),
        settings: d.settings,
        deletions
      }
    };
  }
  validateBackupFile(content) {
    const errors = [];
    const counts = {};
    if (!content || typeof content !== "object") {
      return { isValid: false, errors: ["Invalid backup: Not a valid JSON object."], counts: {} };
    }
    if (content.formatVersion !== "1.0") {
      errors.push(`Unsupported backup format version: ${content.formatVersion}. Expected '1.0'.`);
    }
    if (!content.data || typeof content.data !== "object") {
      errors.push('Backup payload is missing root "data" dictionary.');
      return { isValid: false, errors, counts: {} };
    }
    const expectedKeys = [
      "animals",
      "milkTotals",
      "feedTransactions",
      "inventoryItems",
      "customers",
      "invoices",
      "expenses"
    ];
    for (const key of expectedKeys) {
      if (!Array.isArray(content.data[key])) {
        errors.push(`Missing or corrupt table array: data.${key}`);
      } else {
        counts[key] = content.data[key].length;
      }
    }
    counts.groups = Array.isArray(content.data.groups) ? content.data.groups.length : 0;
    counts.healthCases = Array.isArray(content.data.healthCases) ? content.data.healthCases.length : 0;
    counts.vaccinations = Array.isArray(content.data.vaccinations) ? content.data.vaccinations.length : 0;
    counts.breedingRecords = Array.isArray(content.data.breedingRecords) ? content.data.breedingRecords.length : 0;
    counts.workers = Array.isArray(content.data.workers) ? content.data.workers.length : 0;
    counts.statusHistory = Array.isArray(content.data.statusHistory) ? content.data.statusHistory.length : 0;
    counts.milkDailyTotals = Array.isArray(content.data.milkDailyTotals) ? content.data.milkDailyTotals.length : 0;
    counts.milkIndividualDaily = Array.isArray(content.data.milkIndividualDaily) ? content.data.milkIndividualDaily.length : 0;
    counts.milkIndividuals = Math.max(
      counts.milkIndividualDaily,
      Array.isArray(content.data.milkIndividuals) ? content.data.milkIndividuals.length : 0
    );
    counts.milkTotals = Math.max(counts.milkDailyTotals, counts.milkTotals || 0);
    counts.growthMeasurements = Array.isArray(content.data.growthMeasurements) ? content.data.growthMeasurements.length : 0;
    return {
      isValid: errors.length === 0,
      errors,
      counts
    };
  }
  async restoreFromBackup(payload, options) {
    const validation = this.validateBackupFile(payload);
    if (!validation.isValid) {
      throw new Error(`Backup validation failed: ${validation.errors.join("; ")}`);
    }
    const { data } = payload;
    const mode = options?.mode === "replace" ? "replace" : "merge";
    const errors = [];
    const db = this.animalRepo.db;
    db?.beginBatch?.();
    let inTx = false;
    try {
      db?.run?.("BEGIN TRANSACTION");
      inTx = true;
    } catch {
      inTx = false;
    }
    try {
      if (mode === "replace" && db?.run) {
        const tablesToClear = [
          "milk_individual_daily",
          "milk_daily_totals",
          "milk_individual_entries",
          "milk_total_entries",
          "daily_entry_audit",
          "feed_transactions",
          "inventory_transactions",
          "inventory_items",
          "health_cases",
          "vaccination_records",
          "breeding_records",
          "growth_measurements",
          "payments",
          "delivery_invoices",
          "customers",
          "worker_transactions",
          "workers",
          "expenses",
          "farm_tasks",
          "animals"
        ];
        for (const tbl of tablesToClear) {
          try {
            db.run(`DELETE FROM ${tbl}`);
          } catch {
          }
        }
      }
      if (Array.isArray(data.animals)) {
        for (const item of data.animals) {
          try {
            const existing = await this.animalRepo.findById(item.id);
            if (existing) await this.animalRepo.update(item);
            else await this.animalRepo.create(item);
            await this.animalRepo.addIdentifier({
              id: `${item.id}_PRIMARY`,
              animalId: item.id,
              type: "COW_NUMBER",
              value: item.id
            }).catch(() => {
            });
          } catch (e) {
            errors.push(`animal ${item.id}: ${e.message}`);
          }
        }
      }
      if (Array.isArray(data.statusHistory)) {
        for (const raw of data.statusHistory) {
          try {
            const item = {
              id: raw.id || `sh_${Date.now()}_${Math.random().toString(36).slice(2)}`,
              animalId: raw.animalId || raw.animal_id || "",
              changeType: raw.changeType || raw.change_type || "STATUS_CHANGE",
              oldValue: raw.oldValue ?? raw.old_value ?? null,
              newValue: raw.newValue ?? raw.new_value ?? null,
              date: raw.date || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
              reason: raw.reason || null,
              user: raw.user || raw.user_name || "system",
              createdAt: raw.createdAt || raw.created_at || (/* @__PURE__ */ new Date()).toISOString()
            };
            if (!item.animalId) continue;
            await this.animalRepo.addStatusHistory(item);
          } catch (e) {
            errors.push(`statusHistory ${raw.id}: ${e.message}`);
          }
        }
      }
      if (Array.isArray(data.milkDailyTotals)) {
        for (const item of data.milkDailyTotals) {
          try {
            await this.milkRepo.upsertDailyTotal(item);
          } catch (e) {
            errors.push(`milkDailyTotal ${item.date}: ${e.message}`);
          }
        }
      }
      if (Array.isArray(data.milkIndividualDaily)) {
        const groupedDaily = {};
        for (const item of data.milkIndividualDaily) {
          if (!groupedDaily[item.date]) groupedDaily[item.date] = [];
          groupedDaily[item.date].push(item);
        }
        for (const [date, items] of Object.entries(groupedDaily)) {
          try {
            await this.milkRepo.upsertIndividualDailyBatch(date, items);
          } catch (e) {
            errors.push(`milkIndDaily ${date}: ${e.message}`);
          }
        }
      }
      if (Array.isArray(data.milkTotals)) {
        for (const item of data.milkTotals) {
          try {
            await this.milkRepo.saveTotalEntry(item);
          } catch (e) {
            errors.push(`milkTotal ${item.id}: ${e.message}`);
          }
        }
        const byDate = {};
        for (const item of data.milkTotals) {
          const d = item.date;
          if (!byDate[d]) byDate[d] = { morning: 0, evening: 0, other: 0, fat: [], snf: [], count: 0 };
          const litres = item.totalLitres ?? 0;
          const shift = (item.shift || "").toLowerCase();
          if (shift === "morning" || shift === "am") byDate[d].morning += litres;
          else if (shift === "evening" || shift === "pm") byDate[d].evening += litres;
          else byDate[d].other += litres;
          if (item.fatPercent != null) byDate[d].fat.push(item.fatPercent);
          if (item.snfPercent != null) byDate[d].snf.push(item.snfPercent);
          byDate[d].count++;
        }
        for (const [date, agg] of Object.entries(byDate)) {
          const existing = await this.milkRepo.findDailyTotal(date).catch(() => null);
          if (existing) continue;
          const totalLitres = agg.morning + agg.evening + agg.other;
          const avgFat = agg.fat.length ? agg.fat.reduce((a, b) => a + b, 0) / agg.fat.length : null;
          const avgSnf = agg.snf.length ? agg.snf.reduce((a, b) => a + b, 0) / agg.snf.length : null;
          try {
            await this.milkRepo.upsertDailyTotal({
              date,
              totalLitres,
              morningLitres: agg.morning,
              eveningLitres: agg.evening,
              otherLitres: agg.other,
              avgFatPercent: avgFat ?? void 0,
              avgSnfPercent: avgSnf ?? void 0,
              milkingCows: 0,
              mode: "total",
              updatedAt: (/* @__PURE__ */ new Date()).toISOString()
            });
          } catch (e) {
            errors.push(`milkTotalMigrate ${date}: ${e.message}`);
          }
        }
      }
      if (Array.isArray(data.milkIndividuals)) {
        const grouped = {};
        for (const item of data.milkIndividuals) {
          const key = `${item.date}__${item.shift}`;
          if (!grouped[key]) grouped[key] = [];
          grouped[key].push(item);
        }
        for (const [key, items] of Object.entries(grouped)) {
          try {
            const [date, shift] = key.split("__");
            await this.milkRepo.saveIndividualEntries(date, shift, items);
          } catch (e) {
            errors.push(`milkIndividuals ${key}: ${e.message}`);
          }
        }
        const byAnimalDate = {};
        for (const item of data.milkIndividuals) {
          const key2 = `${item.date}__${item.animalId || item.animal_id || ""}`;
          if (!byAnimalDate[key2]) byAnimalDate[key2] = { morning: 0, evening: 0, other: 0 };
          const litres = item.litres ?? item.totalLitres ?? 0;
          const shift = (item.shift || "").toLowerCase();
          if (shift === "morning" || shift === "am") byAnimalDate[key2].morning += litres;
          else if (shift === "evening" || shift === "pm") byAnimalDate[key2].evening += litres;
          else byAnimalDate[key2].other += litres;
        }
        const indivGrouped = {};
        for (const [k, agg] of Object.entries(byAnimalDate)) {
          const [date2, animalId2] = k.split("__");
          if (!animalId2) continue;
          if (!indivGrouped[date2]) indivGrouped[date2] = [];
          indivGrouped[date2].push({
            date: date2,
            animalId: animalId2,
            morningLitres: agg.morning,
            eveningLitres: agg.evening,
            otherLitres: agg.other,
            totalLitres: agg.morning + agg.evening + agg.other,
            updatedAt: (/* @__PURE__ */ new Date()).toISOString()
          });
        }
        for (const [date2, entries2] of Object.entries(indivGrouped)) {
          try {
            const existingIndiv = await this.milkRepo.listIndividualDaily(date2);
            if (existingIndiv.length > 0) continue;
            await this.milkRepo.upsertIndividualDailyBatch(date2, entries2);
          } catch (e) {
            errors.push(`milkIndivMigrate ${date2}: ${e.message}`);
          }
        }
      }
      if (Array.isArray(data.feedTransactions)) {
        for (const item of data.feedTransactions) {
          try {
            await this.feedRepo.createTransaction(item);
          } catch (e) {
            errors.push(`feed ${item.id}: ${e.message}`);
          }
        }
      }
      if (Array.isArray(data.inventoryItems)) {
        for (const item of data.inventoryItems) {
          try {
            await this.inventoryRepo.saveItem(item);
          } catch (e) {
            errors.push(`invItem ${item.id}: ${e.message}`);
          }
        }
      }
      if (Array.isArray(data.healthCases)) {
        for (const item of data.healthCases) {
          try {
            const existing = await this.healthRepo.findCaseById(item.id);
            if (existing) await this.healthRepo.updateCase(item);
            else await this.healthRepo.createCase(item);
          } catch (e) {
            errors.push(`health ${item.id}: ${e.message}`);
          }
        }
      }
      if (Array.isArray(data.vaccinations)) {
        for (const item of data.vaccinations) {
          try {
            await this.vaccineRepo.createRecord(item);
          } catch (e) {
            errors.push(`vaccine ${item.id}: ${e.message}`);
          }
        }
      }
      if (Array.isArray(data.breedingRecords)) {
        for (const item of data.breedingRecords) {
          try {
            await this.breedingRepo.createRecord(item);
          } catch (e) {
            errors.push(`breeding ${item.id}: ${e.message}`);
          }
        }
      }
      if (Array.isArray(data.growthMeasurements)) {
        for (const item of data.growthMeasurements) {
          try {
            await this.growthRepo.createMeasurement(item);
          } catch (e) {
            errors.push(`growth ${item.id}: ${e.message}`);
          }
        }
      }
      if (Array.isArray(data.customers)) {
        for (const item of data.customers) {
          try {
            await this.customerRepo.save(item);
          } catch (e) {
            errors.push(`customer ${item.id}: ${e.message}`);
          }
        }
      }
      if (Array.isArray(data.invoices)) {
        for (const item of data.invoices) {
          try {
            await this.deliveryRepo.saveInvoice(item);
          } catch (e) {
            errors.push(`invoice ${item.id}: ${e.message}`);
          }
        }
      }
      if (Array.isArray(data.payments)) {
        for (const item of data.payments) {
          try {
            await this.paymentRepo.createPayment(item);
          } catch (e) {
            errors.push(`payment ${item.id}: ${e.message}`);
          }
        }
      }
      if (Array.isArray(data.workers)) {
        for (const item of data.workers) {
          try {
            await this.workerRepo.saveWorker(item);
          } catch (e) {
            errors.push(`worker ${item.id}: ${e.message}`);
          }
        }
      }
      if (Array.isArray(data.workerTransactions)) {
        for (const item of data.workerTransactions) {
          try {
            if (typeof this.workerRepo.createTransaction === "function") {
              await this.workerRepo.createTransaction(item);
            } else if (typeof this.workerRepo.saveTransaction === "function") {
              await this.workerRepo.saveTransaction(item);
            }
          } catch (e) {
            errors.push(`workerTx ${item.id}: ${e.message}`);
          }
        }
      }
      if (Array.isArray(data.expenses)) {
        for (const item of data.expenses) {
          try {
            await this.expenseRepo.createExpense(item);
          } catch (e) {
            errors.push(`expense ${item.id}: ${e.message}`);
          }
        }
      }
      if (Array.isArray(data.groups)) {
        try {
          await this.settingsRepo.saveGroups(data.groups);
        } catch (e) {
          errors.push(`groups: ${e.message}`);
        }
      }
      if (data.settings) {
        try {
          await this.settingsRepo.saveSettings(data.settings);
        } catch (e) {
          errors.push(`settings: ${e.message}`);
        }
      }
      if (Array.isArray(data.milkAllocations)) {
        for (const item of data.milkAllocations) {
          try {
            await this.milkRepo.saveAllocation?.(item);
          } catch (e) {
            errors.push(`milkAlloc ${item.date}: ${e.message}`);
          }
        }
      }
      if (Array.isArray(data.shifts)) {
        for (const item of data.shifts) {
          try {
            await this.milkRepo.saveShift(item);
          } catch (e) {
            errors.push(`shift ${item.id}: ${e.message}`);
          }
        }
      }
      if (Array.isArray(data.reminders)) {
        for (const item of data.reminders) {
          try {
            await this.reminderRepo.saveTask(item);
          } catch (e) {
            errors.push(`reminder ${item.id}: ${e.message}`);
          }
        }
      }
      if (Array.isArray(data.deletions)) {
        for (const del of data.deletions) {
          try {
            switch (del.entityType) {
              case "animal":
                await this.animalRepo.purgeAnimalCompletely(del.entityId);
                break;
              case "milkDailyTotal":
                await this.milkRepo.deleteDailyTotal?.(del.entityId);
                break;
              case "milkIndividualDaily": {
                const [d, aId] = String(del.entityId).split("__");
                if (d && aId) await this.milkRepo.deleteIndividualDaily?.(d, aId);
                break;
              }
              case "milkAllocation":
                await this.milkRepo.deleteAllocation?.(del.entityId);
                break;
              case "breedingRecord":
                await this.breedingRepo.deleteRecord?.(del.entityId);
                break;
              case "healthCase":
                await this.healthRepo.deleteCase?.(del.entityId);
                break;
              case "vaccination":
                await this.vaccineRepo.deleteRecord?.(del.entityId);
                break;
              case "growthMeasurement":
                await this.growthRepo.deleteMeasurement?.(del.entityId);
                break;
              case "statusHistory":
                await this.animalRepo.deleteStatusHistory?.(del.entityId);
                break;
              case "invoice":
                await this.deliveryRepo.deleteInvoice?.(del.entityId);
                break;
              case "feedTransaction":
                await this.feedRepo.deleteTransaction?.(del.entityId);
                break;
              case "expense":
                await this.expenseRepo.deleteExpense?.(del.entityId);
                break;
              case "reminder":
                await this.reminderRepo.deleteTask?.(del.entityId);
                break;
            }
          } catch {
          }
        }
      }
      if (errors.length > 0) {
        console.warn(`[Restore] Completed with ${errors.length} skipped record(s):`, errors.slice(0, 20));
      }
      if (inTx) {
        try {
          db?.run?.("COMMIT");
        } catch {
        }
      }
      return { success: true, restoredCounts: validation.counts };
    } catch (err) {
      if (inTx) {
        try {
          db?.run?.("ROLLBACK");
        } catch {
        }
      }
      throw err;
    } finally {
      db?.endBatch?.();
    }
  }
  async getDatabaseHealth() {
    const animals = await this.animalRepo.listAll();
    const milk = await this.milkRepo.listDailyTotals();
    const feed = await this.feedRepo.listTransactions();
    const inv = await this.inventoryRepo.listItems();
    const health = await this.healthRepo.listCases();
    const breeding = await this.breedingRepo.listRecords();
    const invoices = await this.deliveryRepo.listInvoices();
    const payments = await this.paymentRepo.listAll();
    const expenses = await this.expenseRepo.listExpenses();
    const animalIdSet = new Set(animals.map((a) => a.id));
    const orphanHealth = health.filter((h) => !animalIdSet.has(h.animalId));
    const orphanBreeding = breeding.filter((b) => !animalIdSet.has(b.animalId));
    return {
      recordCounts: {
        animals: animals.length,
        milkShifts: milk.length,
        feedLogs: feed.length,
        inventoryItems: inv.length,
        healthCases: health.length,
        breedingRecords: breeding.length,
        invoices: invoices.length,
        payments: payments.length,
        expenses: expenses.length
      },
      integrity: {
        orphanHealthCases: orphanHealth.length,
        orphanBreedingRecords: orphanBreeding.length,
        status: orphanHealth.length === 0 && orphanBreeding.length === 0 ? "HEALTHY" : "WARNING"
      },
      lastOperationTimestamp: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  async cleanDatabase() {
    const db = this.animalRepo.db;
    if (!db) {
      return {
        expiredTasksRemoved: 0,
        zeroMilkEntriesRemoved: 0,
        wasteTablesDropped: false,
        vacuumed: false
      };
    }
    const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const expiredCountRow = db.get?.(
      `SELECT COUNT(*) as cnt FROM farm_tasks WHERE status = 'Scheduled' AND due_date < ?`,
      [today]
    );
    const expiredTasksRemoved = expiredCountRow?.cnt || 0;
    const zeroMilkRow = db.get?.(
      `SELECT COUNT(*) as cnt FROM milk_individual_entries WHERE litres <= 0`
    );
    const zeroMilkEntriesRemoved = zeroMilkRow?.cnt || 0;
    db.run?.(`DELETE FROM farm_tasks WHERE status = 'Scheduled' AND due_date < ?`, [today]);
    db.run?.(`DELETE FROM milk_individual_entries WHERE litres <= 0`);
    db.exec?.(`
      DROP TABLE IF EXISTS animal_identifiers;
      DROP TABLE IF EXISTS status_history;
      DROP TABLE IF EXISTS audit_logs;
      DROP TABLE IF EXISTS milk_corrections_audit;
    `);
    let vacuumed = false;
    try {
      db.exec?.("VACUUM");
      vacuumed = true;
    } catch (e) {
      console.warn("VACUUM skipped:", e);
    }
    return {
      expiredTasksRemoved,
      zeroMilkEntriesRemoved,
      wasteTablesDropped: true,
      vacuumed
    };
  }
};

// src/domain/services/CsvDataService.ts
var CsvDataService = class {
  constructor(db) {
    this.db = db;
  }
  // Parse CSV string into array of object rows
  parseCsv(csvText) {
    const cleanText = (csvText || "").replace(/^\uFEFF/, "");
    const lines = cleanText.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0);
    if (lines.length < 2) return [];
    const headers = lines[0].split(",").map((h) => h.trim().replace(/^["']|["']$/g, ""));
    const rows = [];
    for (let i = 1; i < lines.length; i++) {
      const values = [];
      let inQuotes = false;
      let currentVal = "";
      for (let c = 0; c < lines[i].length; c++) {
        const char = lines[i][c];
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === "," && !inQuotes) {
          values.push(currentVal.trim().replace(/^["']|["']$/g, ""));
          currentVal = "";
        } else {
          currentVal += char;
        }
      }
      values.push(currentVal.trim().replace(/^["']|["']$/g, ""));
      const rowObj = {};
      headers.forEach((h, idx) => {
        rowObj[h] = values[idx] || "";
      });
      rows.push(rowObj);
    }
    return rows;
  }
  normalizeDate(raw) {
    const s = (raw || "").trim();
    if (!s) return "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const dmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (dmy) {
      const dd = dmy[1].padStart(2, "0");
      const mm = dmy[2].padStart(2, "0");
      return `${dmy[3]}-${mm}-${dd}`;
    }
    const parsed = new Date(s);
    if (!isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
    return "";
  }
  getAnimalsSampleCsv() {
    const headers = [
      "tagNumber",
      "name",
      "breed",
      "category",
      "group",
      "stage",
      "lactation",
      "reproStatus",
      "dob",
      "origin",
      "purchaseDate",
      "purchaseRate",
      "motherTag",
      "semenName",
      "lastBreedingDate",
      "expectedDeliveryDate",
      "dryDate",
      "dailyMilkAvg",
      "notes"
    ].join(",");
    const rows = [
      "C-201,Noor,Friesian,Female,High,Adult,2,Milking,2022-03-15,Purchased,2024-06-01,285000,,Semex Friesian #402,,,,22.5,High yielding purchased cow",
      "C-202,Rani,Friesian Cross,Female,Dry,Adult,1,Pregnant,2023-01-20,Farm Born,,,C-101,ABS Holstein #112,2026-06-01,2027-03-11,2027-01-10,0,Confirmed pregnant farm-born cow",
      "C-203,Chanda,Sahiwal,Female,Calf,Calf,0,Nil,2026-09-10,Farm Born,,,C-201,Sahiwal Elite #7,,,,0,Heifer calf from Noor"
    ];
    return `${headers}
${rows.join("\n")}`;
  }
  // --- ANIMAL CSV ---
  previewAnimalsCsv(csvText) {
    const rows = this.parseCsv(csvText);
    const validRows = [];
    const invalidRows = [];
    const duplicates = [];
    const existingIds = new Set(
      this.db.all("SELECT id FROM animals").map((r) => r.id.toLowerCase())
    );
    const existingGroups = this.db.all("SELECT name FROM groups_list").map((g) => g.name);
    rows.forEach((r, idx) => {
      const rowNum = idx + 2;
      const issues = [];
      const tagNumber = (r.tagNumber || r.ID || r.id || r["Animal ID"] || r.cowNumber || "").trim();
      const id = tagNumber;
      const rawSex = (r.category || r.Category || r.Sex || r.sex || "Female").trim();
      const sex = /^m(ale)?$/i.test(rawSex) || /bull/i.test(rawSex) ? "Male" : "Female";
      const dobRaw = (r.dob || r.DOB || r["Date of Birth"] || "").trim();
      const dob = this.normalizeDate(dobRaw);
      const breed = (r.breed || r.Breed || "Friesian Cross").trim();
      const rawGroup = (r.group || r.Group || r["Group Name"] || "High").trim();
      const matchedGroup = existingGroups.find((g) => g.toLowerCase() === rawGroup.toLowerCase()) || rawGroup || "High";
      if (!id) {
        issues.push({ row: rowNum, field: "tagNumber", value: id, message: "tagNumber / Animal ID is required" });
      } else if (existingIds.has(id.toLowerCase())) {
        duplicates.push({ row: rowNum, identifier: id });
        issues.push({ row: rowNum, field: "tagNumber", value: id, message: `Animal '${id}' already exists` });
      }
      if (!dob) {
        issues.push({ row: rowNum, field: "dob", value: dobRaw, message: "Valid DOB (YYYY-MM-DD or DD-MM-YYYY) is required" });
      }
      if (issues.length > 0) {
        invalidRows.push({ row: rowNum, data: r, issues });
      } else {
        existingIds.add(id.toLowerCase());
        const stage = (r.stage || r.Stage || (sex === "Female" ? "Adult" : "Male")).trim();
        const isYoungFemale = sex === "Female" && (stage === "Calf" || stage === "Heifer");
        const reproStatus = (r.reproStatus || r["Repro Status"] || (sex === "Female" ? isYoungFemale ? "Nil" : "Milking" : "N/A")).trim();
        const milkStatus = (r.milkStatus || r["Milk Status"] || (sex === "Female" ? isYoungFemale ? "Not Milking" : reproStatus === "Pregnant" || reproStatus === "Dry" ? "Dry" : "Milking" : "Not Milking")).trim();
        const originRaw = (r.origin || r.Origin || "Farm Born").trim();
        const origin = /purch/i.test(originRaw) ? "Purchased" : "Farm Born";
        const purchaseRate = parseFloat(r.purchaseRate || r.purchasePrice || r["Purchase Rate"] || "0") || 0;
        const purchaseDate = this.normalizeDate(r.purchaseDate || r["Purchase Date"] || "");
        const lactationRaw = parseInt(r.lactation || r.lactationNumber || r.Lactation || (isYoungFemale ? "0" : "1"), 10);
        const lactationNumber = isNaN(lactationRaw) ? isYoungFemale ? 0 : 1 : Math.max(0, lactationRaw);
        const motherTag = (r.motherTag || r.damId || r["Mother Tag"] || "").trim() || void 0;
        const semenName = (r.semenName || r["Semen Name"] || r.sireId || "").trim() || void 0;
        const lastBreedingDate = this.normalizeDate(r.lastBreedingDate || "");
        const expectedDeliveryDate = this.normalizeDate(r.expectedDeliveryDate || "");
        const dryDate = this.normalizeDate(r.dryDate || "");
        const dailyMilkAvg = parseFloat(r.dailyMilkAvg || "0") || 0;
        validRows.push({
          id,
          name: (r.name || r.Name || "").trim() || void 0,
          cowNumber: tagNumber,
          tag1: tagNumber,
          tag2: (r["Tag 2"] || r.tag2 || "").trim() || void 0,
          origin,
          sex,
          dob,
          breed,
          group: matchedGroup,
          stage,
          reproStatus,
          milkStatus,
          status: "Active",
          lactationNumber,
          purchaseDate: origin === "Purchased" ? purchaseDate || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10) : void 0,
          purchasePrice: origin === "Purchased" ? purchaseRate : 0,
          damId: motherTag,
          semenName,
          lastBreedingDate: lastBreedingDate || void 0,
          expectedDeliveryDate: expectedDeliveryDate || void 0,
          dryDate: dryDate || void 0,
          dailyMilkAvg: dailyMilkAvg > 0 ? dailyMilkAvg : void 0,
          notes: (r.notes || r.Notes || "").trim() || "Imported via Bulk CSV",
          createdAt: (/* @__PURE__ */ new Date()).toISOString(),
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        });
      }
    });
    return {
      module: "ANIMALS",
      totalRows: rows.length,
      validRows,
      invalidRows,
      duplicates,
      canImport: validRows.length > 0 && invalidRows.length === 0
    };
  }
  // --- MILK CSV ---
  previewMilkCsv(csvText) {
    const rows = this.parseCsv(csvText);
    const validRows = [];
    const invalidRows = [];
    const duplicates = [];
    const existingTotals = new Set(
      this.db.all("SELECT date, shift FROM milk_total_entries").map((r) => `${r.date}_${r.shift.toLowerCase()}`)
    );
    rows.forEach((r, idx) => {
      const rowNum = idx + 2;
      const issues = [];
      const date = (r.Date || r.date || "").trim();
      const shift = (r.Shift || r.shift || "Morning").trim();
      const litres = parseFloat(r.Litres || r.litres || r["Total Litres"] || "0");
      const fat = r.Fat || r.fat || r["Fat %"] ? parseFloat(r.Fat || r.fat || r["Fat %"]) : void 0;
      const snf = r.SNF || r.snf || r["SNF %"] ? parseFloat(r.SNF || r.snf || r["SNF %"]) : void 0;
      if (!date || isNaN(new Date(date).getTime())) {
        issues.push({ row: rowNum, field: "date", value: date, message: "Valid Date (YYYY-MM-DD) is required" });
      }
      if (!litres || litres <= 0) {
        issues.push({ row: rowNum, field: "litres", value: litres, message: "Litres must be greater than 0" });
      }
      const key = `${date}_${shift.toLowerCase()}`;
      if (existingTotals.has(key)) {
        duplicates.push({ row: rowNum, identifier: `${date} ${shift}` });
        issues.push({ row: rowNum, field: "shift", value: shift, message: `Shift ${shift} on ${date} already exists` });
      }
      if (issues.length > 0) {
        invalidRows.push({ row: rowNum, data: r, issues });
      } else {
        existingTotals.add(key);
        validRows.push({
          id: `MILK_TOT_${Date.now()}_${idx}`,
          date,
          shift,
          totalLitres: litres,
          fatPercent: fat,
          snfPercent: snf,
          mode: "total",
          locked: 0,
          notes: r.Notes || r.notes || "Imported via CSV",
          createdAt: (/* @__PURE__ */ new Date()).toISOString(),
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        });
      }
    });
    return {
      module: "MILK",
      totalRows: rows.length,
      validRows,
      invalidRows,
      duplicates,
      canImport: validRows.length > 0 && invalidRows.length === 0
    };
  }
  // --- CUSTOMER CSV ---
  previewCustomersCsv(csvText) {
    const rows = this.parseCsv(csvText);
    const validRows = [];
    const invalidRows = [];
    const duplicates = [];
    const existingNames = new Set(
      this.db.all("SELECT name FROM customers").map((r) => r.name.toLowerCase())
    );
    rows.forEach((r, idx) => {
      const rowNum = idx + 2;
      const issues = [];
      const name = (r.Name || r.name || r["Customer Name"] || "").trim();
      const rate = parseFloat(r["Rate per L"] || r.rate || r.defaultRatePerL || "210");
      const terms = parseInt(r["Payment Terms"] || r.terms || r.paymentTermsDays || "7", 10);
      if (!name) {
        issues.push({ row: rowNum, field: "name", value: name, message: "Customer name is required" });
      } else if (existingNames.has(name.toLowerCase())) {
        duplicates.push({ row: rowNum, identifier: name });
        issues.push({ row: rowNum, field: "name", value: name, message: `Customer '${name}' already exists` });
      }
      if (issues.length > 0) {
        invalidRows.push({ row: rowNum, data: r, issues });
      } else {
        existingNames.add(name.toLowerCase());
        validRows.push({
          id: `CUST_${Date.now()}_${idx}`,
          name,
          company: r.Company || r.company || "",
          phone: r.Phone || r.phone || "",
          address: r.Address || r.address || "",
          defaultRatePerL: rate,
          paymentTermsDays: terms,
          status: "Active",
          notes: r.Notes || r.notes || "Imported via CSV",
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        });
      }
    });
    return {
      module: "CUSTOMERS",
      totalRows: rows.length,
      validRows,
      invalidRows,
      duplicates,
      canImport: validRows.length > 0 && invalidRows.length === 0
    };
  }
  // Transactionally execute import
  executeImport(preview, user = "Operator") {
    if (preview.validRows.length === 0) {
      throw new Error("No valid rows to import.");
    }
    return this.db.transaction(() => {
      const now = (/* @__PURE__ */ new Date()).toISOString();
      if (preview.module === "ANIMALS") {
        const createdGroups = /* @__PURE__ */ new Set();
        for (const a of preview.validRows) {
          if (a.group && !createdGroups.has(a.group)) {
            this.db.run(`INSERT OR IGNORE INTO groups_list (name) VALUES (?)`, [a.group]);
            createdGroups.add(a.group);
          }
          this.db.run(
            `INSERT OR REPLACE INTO animals (
              id, name, cow_number, tag1, tag2, origin, sex, dob, breed, group_name,
              stage, repro_status, milk_status, status, lactation_number,
              purchase_date, purchase_price, dam_id, semen_name,
              notes, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              a.id,
              a.name || null,
              a.cowNumber,
              a.tag1,
              a.tag2 || null,
              a.origin || "Farm Born",
              a.sex,
              a.dob,
              a.breed,
              a.group,
              a.stage,
              a.reproStatus,
              a.milkStatus,
              a.status,
              a.lactationNumber ?? 0,
              a.purchaseDate || null,
              a.purchasePrice ?? 0,
              a.damId || null,
              a.semenName || null,
              a.notes,
              a.createdAt,
              a.updatedAt
            ]
          );
        }
      } else if (preview.module === "MILK") {
        for (const m of preview.validRows) {
          this.db.run(
            `INSERT OR REPLACE INTO milk_total_entries (
              id, date, shift, total_litres, fat_percent, snf_percent,
              mode, locked, notes, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              m.id,
              m.date,
              m.shift,
              m.totalLitres,
              m.fatPercent || null,
              m.snfPercent || null,
              m.mode,
              m.locked,
              m.notes,
              m.createdAt,
              m.updatedAt
            ]
          );
        }
      } else if (preview.module === "CUSTOMERS") {
        for (const c of preview.validRows) {
          this.db.run(
            `INSERT OR REPLACE INTO customers (
              id, name, company, phone, address, default_rate_per_l,
              payment_terms_days, status, notes, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              c.id,
              c.name,
              c.company,
              c.phone,
              c.address,
              c.defaultRatePerL,
              c.paymentTermsDays,
              c.status,
              c.notes,
              c.createdAt
            ]
          );
        }
      }
      try {
        this.db.run(
          `INSERT INTO csv_import_logs (id, module, filename, rows_imported, rows_skipped, imported_by, timestamp)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            `CSV_LOG_${Date.now()}`,
            preview.module,
            `${preview.module.toLowerCase()}_import.csv`,
            preview.validRows.length,
            preview.invalidRows.length,
            user,
            now
          ]
        );
      } catch {
      }
      return { success: true, count: preview.validRows.length };
    });
  }
  // --- EXPORT TO CSV ---
  exportAnimalsCsv() {
    const rows = this.db.all("SELECT * FROM animals ORDER BY id ASC");
    const headers = ["ID", "Cow Number", "Tag 1", "Tag 2", "Sex", "DOB", "Breed", "Group Name", "Stage", "Status"];
    const lines = [headers.join(",")];
    for (const r of rows) {
      lines.push(
        [
          `"${r.id}"`,
          `"${r.cow_number || ""}"`,
          `"${r.tag1 || ""}"`,
          `"${r.tag2 || ""}"`,
          `"${r.sex}"`,
          `"${r.dob}"`,
          `"${r.breed}"`,
          `"${r.group_name}"`,
          `"${r.stage}"`,
          `"${r.status}"`
        ].join(",")
      );
    }
    return lines.join("\n");
  }
  exportMilkCsv() {
    const rows = this.db.all("SELECT * FROM milk_total_entries ORDER BY date DESC, shift DESC");
    const headers = ["Date", "Shift", "Total Litres", "Fat %", "SNF %", "Locked", "Notes"];
    const lines = [headers.join(",")];
    for (const r of rows) {
      lines.push(
        [
          `"${r.date}"`,
          `"${r.shift}"`,
          r.total_litres,
          r.fat_percent != null ? r.fat_percent : "",
          r.snf_percent != null ? r.snf_percent : "",
          r.locked ? "Yes" : "No",
          `"${(r.notes || "").replace(/"/g, '""')}"`
        ].join(",")
      );
    }
    return lines.join("\n");
  }
};

// src/domain/services/SyncService.ts
function hashSyncObject(obj) {
  const str = typeof obj === "string" ? obj : JSON.stringify(obj ?? {});
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}
function stripTimestamps(obj) {
  if (!obj || typeof obj !== "object") return obj;
  const copy = {};
  for (const k of Object.keys(obj).sort()) {
    if (k === "updatedAt" || k === "createdAt") continue;
    copy[k] = obj[k];
  }
  return copy;
}
var SyncService = class {
  constructor(db, backupService, reminderRepo) {
    this.db = db;
    this.backupService = backupService;
    this.reminderRepo = reminderRepo;
    this.exchangeLock = null;
  }
  getMeta(key) {
    try {
      const row = this.db.get("SELECT value FROM sync_meta WHERE key = ?", [key]);
      return row?.value ?? null;
    } catch {
      return null;
    }
  }
  setMeta(key, value) {
    this.db.run("INSERT OR REPLACE INTO sync_meta (key, value) VALUES (?, ?)", [key, String(value)]);
  }
  ensureIdentity() {
    const hwId = typeof window !== "undefined" ? window.AndroidPrint?.getDeviceId?.() || (() => {
      try {
        return localStorage.getItem("ba_device_id");
      } catch {
        return "";
      }
    })() : "";
    let deviceId = hwId || this.getMeta("device_id");
    if (!deviceId) {
      deviceId = `DEV_${Date.now().toString(36).toUpperCase()}_${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    }
    if (this.getMeta("device_id") !== deviceId) {
      this.setMeta("device_id", deviceId);
    }
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("ba_device_id", deviceId);
      } catch {
      }
    }
    const hwName = typeof window !== "undefined" ? String(window.AndroidPrint?.getDeviceName?.() || "") : "";
    let deviceName = this.getMeta("device_name");
    if (!deviceName || hwName && deviceName === "Mobile Device") {
      const resolvedName = hwName || (typeof window === "undefined" ? "Farm Laptop (Hub)" : "Mobile Device");
      deviceName = resolvedName;
      this.setMeta("device_name", resolvedName);
    }
    let syncPin = this.getMeta("sync_pin");
    if (!syncPin) {
      syncPin = String(Math.floor(1e5 + Math.random() * 9e5));
      this.setMeta("sync_pin", syncPin);
    }
    const priorityMode = this.getMeta("priority_mode") || "laptop_wins";
    const peerUrl = this.getMeta("peer_url") || "";
    const remoteUrl = this.getMeta("remote_url") || "";
    const lastSyncAt = this.getMeta("last_sync_at") || "";
    return { deviceId, deviceName, syncPin, priorityMode, peerUrl, remoteUrl, lastSyncAt };
  }
  updateConfig(cfg) {
    this.ensureIdentity();
    if (cfg.deviceName !== void 0) this.setMeta("device_name", cfg.deviceName.trim() || "Farm Device");
    if (cfg.syncPin !== void 0 && cfg.syncPin.trim()) this.setMeta("sync_pin", cfg.syncPin.trim());
    if (cfg.priorityMode) this.setMeta("priority_mode", cfg.priorityMode);
    if (cfg.peerUrl !== void 0) this.setMeta("peer_url", cfg.peerUrl.trim());
    if (cfg.remoteUrl !== void 0) this.setMeta("remote_url", cfg.remoteUrl.trim());
    return this.ensureIdentity();
  }
  listConflicts(status) {
    let sql = "SELECT * FROM sync_conflicts";
    const params = [];
    if (status) {
      sql += " WHERE status = ?";
      params.push(status);
    }
    sql += " ORDER BY created_at DESC LIMIT 100";
    const rows = this.db.all(sql, params);
    return rows.map((r) => ({
      id: r.id,
      entityType: r.entity_type,
      entityId: r.entity_id,
      fieldSummary: r.field_summary,
      localValue: JSON.parse(r.local_value_json),
      remoteValue: JSON.parse(r.remote_value_json),
      winner: r.winner,
      status: r.status,
      reminderId: r.reminder_id ?? void 0,
      createdAt: r.created_at,
      resolvedAt: r.resolved_at ?? void 0
    }));
  }
  listLogs(limit = 20) {
    const rows = this.db.all("SELECT * FROM sync_logs ORDER BY created_at DESC LIMIT ?", [limit]);
    return rows.map((r) => ({
      id: r.id,
      peerName: r.peer_name,
      peerUrl: r.peer_url,
      direction: r.direction,
      pushedCount: r.pushed_count,
      pulledCount: r.pulled_count,
      conflictsCount: r.conflicts_count,
      checksum: r.checksum,
      status: r.status,
      errorMessage: r.error_message ?? void 0,
      createdAt: r.created_at
    }));
  }
  ensureSyncDevicesTable() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS sync_devices (
        device_id TEXT PRIMARY KEY,
        custom_name TEXT NOT NULL,
        reported_name TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        priority INTEGER NOT NULL DEFAULT 3,
        requested_at TEXT NOT NULL,
        approved_at TEXT
      );
    `);
    try {
      this.db.exec("ALTER TABLE sync_devices ADD COLUMN priority INTEGER NOT NULL DEFAULT 3;");
    } catch {
    }
  }
  listDevices() {
    this.ensureSyncDevicesTable();
    const rows = this.db.all("SELECT * FROM sync_devices ORDER BY priority ASC, requested_at DESC");
    return rows.map((r) => ({
      deviceId: r.device_id,
      customName: r.custom_name,
      reportedName: r.reported_name || r.custom_name,
      status: r.status,
      priority: Number(r.priority ?? 3),
      requestedAt: r.requested_at,
      approvedAt: r.approved_at ?? void 0
    }));
  }
  requestPair(params) {
    const identity = this.ensureIdentity();
    if (identity.syncPin && params.pin !== identity.syncPin) {
      throw new Error("Invalid Pairing PIN. Please check the PIN shown on the Laptop.");
    }
    this.ensureSyncDevicesTable();
    const existing = this.db.get("SELECT * FROM sync_devices WHERE device_id = ?", [params.deviceId]);
    if (existing) {
      return {
        deviceId: existing.device_id,
        customName: existing.custom_name,
        status: existing.status,
        priority: Number(existing.priority ?? 3)
      };
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const name = (params.deviceName || "Mobile Device").trim();
    this.db.run(
      `INSERT INTO sync_devices (device_id, custom_name, reported_name, status, priority, requested_at)
       VALUES (?, ?, ?, 'pending', 3, ?)`,
      [params.deviceId, name, name, now]
    );
    return { deviceId: params.deviceId, customName: name, status: "pending", priority: 3 };
  }
  approveDevice(deviceId, customName, priority) {
    this.ensureSyncDevicesTable();
    const existing = this.db.get("SELECT * FROM sync_devices WHERE device_id = ?", [deviceId]);
    if (!existing) throw new Error("Device request not found.");
    const finalName = (customName || existing.custom_name || "Paired Device").trim();
    const finalPriority = Math.min(5, Math.max(1, Number(priority ?? existing.priority ?? 3)));
    const now = (/* @__PURE__ */ new Date()).toISOString();
    this.db.run(
      `UPDATE sync_devices SET status = 'approved', custom_name = ?, priority = ?, approved_at = ? WHERE device_id = ?`,
      [finalName, finalPriority, now, deviceId]
    );
    return { deviceId, customName: finalName, priority: finalPriority, status: "approved" };
  }
  rejectDevice(deviceId) {
    this.ensureSyncDevicesTable();
    this.db.run(`UPDATE sync_devices SET status = 'rejected' WHERE device_id = ?`, [deviceId]);
    return { deviceId, status: "rejected" };
  }
  deleteDevice(deviceId) {
    this.ensureSyncDevicesTable();
    this.db.run(`DELETE FROM sync_devices WHERE device_id = ?`, [deviceId]);
    return { deviceId, deleted: true };
  }
  clearAllConflicts() {
    this.db.run(`DELETE FROM sync_conflicts`);
    this.db.run(`DELETE FROM farm_tasks WHERE auto_key LIKE 'SYNC_CONFLICT_%'`);
    return { cleared: true };
  }
  /**
   * Executes an atomic two-way merge on the Hub (Laptop) side:
   * - Validates PIN & backup schema
   * - Compares key-indexed entities (animals, milkDailyTotals, breedingRecords, healthCases, settings)
   * - Applies priorityMode on conflicts & logs conflicts + creates Reminders
   * - Returns merged authoritativeBackup + checksum + conflict list
   */
  async exchange(params) {
    const prev = this.exchangeLock || Promise.resolve();
    let release;
    const next = new Promise((res) => {
      release = res;
    });
    this.exchangeLock = prev.then(() => next).catch(() => next);
    try {
      await prev;
      return await this.runExchangeInternal(params);
    } finally {
      release();
    }
  }
  async runExchangeInternal(params) {
    const identity = this.ensureIdentity();
    if (identity.syncPin && params.pin !== identity.syncPin) {
      throw new Error("Invalid Pairing PIN. Please check the PIN shown on the Laptop.");
    }
    let assignedPeerName = params.peerName || "Mobile Device";
    let assignedDevicePriority = 3;
    if (params.deviceId) {
      const pairState = this.requestPair({
        deviceId: params.deviceId,
        deviceName: params.peerName,
        pin: params.pin
      });
      if (pairState.status !== "approved") {
        throw new Error(
          pairState.status === "rejected" ? "Connection request was rejected by Laptop admin." : "Device approval pending: Please accept this request on the Laptop (Settings \u2192 Sync & Devices)."
        );
      }
      assignedPeerName = pairState.customName || assignedPeerName;
      assignedDevicePriority = Number(pairState.priority ?? 3);
    }
    const validation = this.backupService.validateBackupFile(params.payload);
    if (!validation.isValid) {
      throw new Error(`Invalid sync payload: ${validation.errors.join("; ")}`);
    }
    const localBackup = await this.backupService.generateFullBackup();
    const remoteData = params.payload.data || {};
    const localData = localBackup.data || {};
    const priorityMode = identity.priorityMode;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const today = now.slice(0, 10);
    const since = params.since ? String(params.since) : "";
    const isIncremental = Boolean(since);
    let pulledCount = 0;
    let pushedCount = 0;
    const detectedConflicts = [];
    const pulledByKey = {};
    const mergeArrayByKey = async (entityType, localArr, remoteArr, keyFn, summaryFn, outKey) => {
      const localMap = /* @__PURE__ */ new Map();
      for (const item of localArr || []) {
        const k = keyFn(item);
        if (k) localMap.set(k, item);
      }
      const remoteMap = /* @__PURE__ */ new Map();
      for (const item of remoteArr || []) {
        const k = keyFn(item);
        if (k) remoteMap.set(k, item);
      }
      const merged = [];
      const pulledItems = [];
      const allKeys = /* @__PURE__ */ new Set([...localMap.keys(), ...remoteMap.keys()]);
      for (const k of allKeys) {
        const l = localMap.get(k);
        const r = remoteMap.get(k);
        if (l && !r) {
          merged.push(l);
          const lTime = String(l.updatedAt || l.createdAt || "");
          if (!isIncremental || lTime > since) pushedCount++;
        } else if (!l && r) {
          merged.push(r);
          pulledItems.push(r);
          pulledCount++;
        } else if (l && r) {
          const lHash = hashSyncObject(stripTimestamps(l));
          const rHash = hashSyncObject(stripTimestamps(r));
          if (lHash === rHash) {
            merged.push(l);
          } else {
            const lMs = Date.parse(String(l.updatedAt || l.createdAt || "")) || 0;
            const rMs = Date.parse(String(r.updatedAt || r.createdAt || "")) || 0;
            if (rMs > lMs) {
              merged.push(r);
              pulledItems.push(r);
              pulledCount++;
              continue;
            }
            if (lMs > rMs) {
              merged.push(l);
              pushedCount++;
              continue;
            }
            let winner = "local";
            if (assignedDevicePriority <= 1 || priorityMode === "mobile_wins") {
              winner = "remote";
            } else {
              winner = "local";
            }
            const chosen = winner === "local" ? l : r;
            merged.push(chosen);
            if (winner === "remote") {
              pulledItems.push(r);
              pulledCount++;
            } else {
              pushedCount++;
            }
            const conflictId = `CONF_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
            const reminderId = `REM_SYNC_${conflictId}`;
            const summary = summaryFn(l);
            const conflict = {
              id: conflictId,
              entityType,
              entityId: k,
              fieldSummary: summary,
              localValue: l,
              remoteValue: r,
              winner,
              status: "pending",
              reminderId,
              createdAt: now
            };
            detectedConflicts.push(conflict);
          }
        }
      }
      if (outKey) pulledByKey[outKey] = pulledItems;
      return merged;
    };
    const mergedData = {
      ...localData,
      animals: await mergeArrayByKey(
        "animal",
        localData.animals,
        remoteData.animals,
        (a) => a.id,
        (a) => `Cow ${a.cowNumber || a.tag1 || a.id}${a.name ? ` (${a.name})` : ""}`
      ),
      milkDailyTotals: await mergeArrayByKey(
        "milk_daily",
        localData.milkDailyTotals,
        remoteData.milkDailyTotals,
        (m) => m.date,
        (m) => `Daily Milk (${m.date})`
      ),
      milkIndividualDaily: await mergeArrayByKey(
        "milk_individual_daily",
        localData.milkIndividualDaily,
        remoteData.milkIndividualDaily,
        (m) => `${m.date}__${m.animalId}`,
        (m) => `Cow ${m.animalId} Milk (${m.date})`
      ),
      milkAllocations: await mergeArrayByKey(
        "milk_allocation",
        localData.milkAllocations || [],
        remoteData.milkAllocations || [],
        (a) => a.date,
        (a) => `Milk Allocation (${a.date})`
      ),
      breedingRecords: await mergeArrayByKey(
        "breeding",
        localData.breedingRecords,
        remoteData.breedingRecords,
        (b) => b.id,
        (b) => `Breeding ${b.animalId} (${b.event || b.date})`
      ),
      healthCases: await mergeArrayByKey(
        "health",
        localData.healthCases,
        remoteData.healthCases,
        (h) => h.id,
        (h) => `Health ${h.animalId} (${h.diagnosis || h.date})`
      ),
      vaccinations: await mergeArrayByKey(
        "vaccination",
        localData.vaccinations,
        remoteData.vaccinations,
        (v) => v.id,
        (v) => `Vaccine ${v.animalId}`
      ),
      feedTransactions: await mergeArrayByKey(
        "feed",
        localData.feedTransactions,
        remoteData.feedTransactions,
        (f) => f.id,
        (f) => `Feed ${f.date}`
      ),
      inventoryItems: await mergeArrayByKey(
        "inventory",
        localData.inventoryItems,
        remoteData.inventoryItems,
        (i) => i.id,
        (i) => `Inventory ${i.name || i.id}`
      ),
      customers: await mergeArrayByKey(
        "customer",
        localData.customers,
        remoteData.customers,
        (c) => c.id,
        (c) => `Customer ${c.name || c.id}`
      ),
      invoices: await mergeArrayByKey(
        "invoice",
        localData.invoices,
        remoteData.invoices,
        (i) => i.id,
        (i) => `Invoice ${i.id}`
      ),
      payments: await mergeArrayByKey(
        "payment",
        localData.payments,
        remoteData.payments,
        (p) => p.id,
        (p) => `Payment ${p.id}`
      ),
      workers: await mergeArrayByKey(
        "worker",
        localData.workers,
        remoteData.workers,
        (w) => w.id,
        (w) => `Worker ${w.name || w.id}`
      ),
      expenses: await mergeArrayByKey(
        "expense",
        localData.expenses,
        remoteData.expenses,
        (e) => e.id,
        (e) => `Expense ${e.category} (${e.date})`
      ),
      inventoryTransactions: await mergeArrayByKey(
        "inventory_tx",
        localData.inventoryTransactions || [],
        remoteData.inventoryTransactions || [],
        (t) => t.id,
        (t) => `Inventory Tx ${t.id}`
      ),
      growthMeasurements: await mergeArrayByKey(
        "growth",
        localData.growthMeasurements || [],
        remoteData.growthMeasurements || [],
        (g) => g.id,
        (g) => `Growth ${g.animalId}`
      ),
      workerTransactions: await mergeArrayByKey(
        "worker_tx",
        localData.workerTransactions || [],
        remoteData.workerTransactions || [],
        (w) => w.id,
        (w) => `Worker Tx ${w.id}`
      ),
      reminders: await mergeArrayByKey(
        "reminder",
        localData.reminders || [],
        remoteData.reminders || [],
        (r) => r.id,
        (r) => `Task ${r.title || r.id}`
      ),
      milkTotals: await mergeArrayByKey(
        "milk_total",
        localData.milkTotals || [],
        remoteData.milkTotals || [],
        (m) => m.id,
        (m) => `Milk Total ${m.date}`
      ),
      milkIndividuals: await mergeArrayByKey(
        "milk_individual",
        localData.milkIndividuals || [],
        remoteData.milkIndividuals || [],
        (m) => m.id,
        (m) => `Milk Ind ${m.animalId}`
      ),
      groups: Array.from(/* @__PURE__ */ new Set([...localData.groups || [], ...remoteData.groups || []]))
    };
    const mergedPayload = {
      formatVersion: "1.0",
      schemaVersion: 10,
      exportedAt: now,
      appVersion: "1.0.0",
      data: mergedData
    };
    const sinceMs = since ? Date.parse(since) : NaN;
    const effectiveSince = !isNaN(sinceMs) ? new Date(sinceMs - 12e4).toISOString() : since;
    const isAfterSince = (item) => !effectiveSince || String(item?.updatedAt || item?.createdAt || "") > effectiveSince;
    let localDeletions = [];
    try {
      localDeletions = this.db.all(
        "SELECT entity_type AS entityType, entity_id AS entityId, deleted_at AS deletedAt FROM sync_deletions WHERE deleted_at > ?",
        [effectiveSince || ""]
      );
    } catch {
    }
    const remoteDeletions = Array.isArray(remoteData.deletions) ? remoteData.deletions : [];
    const mergedDeletionsMap = /* @__PURE__ */ new Map();
    for (const d of [...localDeletions, ...remoteDeletions]) {
      mergedDeletionsMap.set(`${d.entityType}:${d.entityId}`, d);
    }
    const mergedDeletions = Array.from(mergedDeletionsMap.values());
    if (mergedDeletions.length > 0) {
      const delSet = new Set(mergedDeletions.map((d) => `${d.entityType}:${d.entityId}`));
      mergedData.animals = (mergedData.animals || []).filter((a) => !delSet.has(`animal:${a.id}`));
      mergedData.milkDailyTotals = (mergedData.milkDailyTotals || []).filter((m) => !delSet.has(`milkDailyTotal:${m.date}`));
      mergedData.milkIndividualDaily = (mergedData.milkIndividualDaily || []).filter(
        (m) => !delSet.has(`milkIndividualDaily:${m.date}__${m.animalId}`)
      );
      mergedData.milkAllocations = (mergedData.milkAllocations || []).filter((a) => !delSet.has(`milkAllocation:${a.date}`));
      mergedData.breedingRecords = (mergedData.breedingRecords || []).filter((b) => !delSet.has(`breedingRecord:${b.id}`));
      mergedData.healthCases = (mergedData.healthCases || []).filter((h) => !delSet.has(`healthCase:${h.id}`));
      mergedData.vaccinations = (mergedData.vaccinations || []).filter((v) => !delSet.has(`vaccination:${v.id}`));
      mergedData.growthMeasurements = (mergedData.growthMeasurements || []).filter((g) => !delSet.has(`growthMeasurement:${g.id}`));
      mergedData.invoices = (mergedData.invoices || []).filter((i) => !delSet.has(`invoice:${i.id}`));
      mergedData.feedTransactions = (mergedData.feedTransactions || []).filter((f) => !delSet.has(`feedTransaction:${f.id}`));
      mergedData.expenses = (mergedData.expenses || []).filter((e) => !delSet.has(`expense:${e.id}`));
      mergedData.reminders = (mergedData.reminders || []).filter((r) => !delSet.has(`reminder:${r.id}`));
    }
    const responsePayload = isIncremental ? {
      formatVersion: "1.0",
      schemaVersion: 10,
      exportedAt: now,
      appVersion: "1.0.0",
      data: {
        animals: (mergedData.animals || []).filter(isAfterSince),
        groups: mergedData.groups || [],
        shifts: mergedData.shifts || [],
        milkDailyTotals: (mergedData.milkDailyTotals || []).filter(isAfterSince),
        milkIndividualDaily: (mergedData.milkIndividualDaily || []).filter(isAfterSince),
        milkAllocations: (mergedData.milkAllocations || []).filter(isAfterSince),
        milkTotals: (mergedData.milkTotals || []).filter(isAfterSince),
        milkIndividuals: (mergedData.milkIndividuals || []).filter(isAfterSince),
        feedTransactions: (mergedData.feedTransactions || []).filter(isAfterSince),
        inventoryItems: (mergedData.inventoryItems || []).filter(isAfterSince),
        inventoryTransactions: (mergedData.inventoryTransactions || []).filter(isAfterSince),
        healthCases: (mergedData.healthCases || []).filter(isAfterSince),
        vaccinations: (mergedData.vaccinations || []).filter(isAfterSince),
        breedingRecords: (mergedData.breedingRecords || []).filter(isAfterSince),
        growthMeasurements: (mergedData.growthMeasurements || []).filter(isAfterSince),
        customers: (mergedData.customers || []).filter(isAfterSince),
        invoices: (mergedData.invoices || []).filter(isAfterSince),
        payments: (mergedData.payments || []).filter(isAfterSince),
        workers: (mergedData.workers || []).filter(isAfterSince),
        workerTransactions: (mergedData.workerTransactions || []).filter(isAfterSince),
        expenses: (mergedData.expenses || []).filter(isAfterSince),
        reminders: (mergedData.reminders || []).filter(isAfterSince),
        settings: mergedData.settings,
        deletions: mergedDeletions
      }
    } : {
      ...mergedPayload,
      data: {
        ...mergedPayload.data,
        deletions: mergedDeletions
      }
    };
    await this.backupService.restoreFromBackup(
      isIncremental ? {
        ...responsePayload,
        data: {
          ...responsePayload.data,
          animals: (remoteData.animals || []).filter(
            (r) => mergedData.animals.some((m) => m.id === r.id && m.updatedAt === r.updatedAt)
          )
        }
      } : mergedPayload,
      { mode: "merge" }
    );
    for (const c of detectedConflicts) {
      this.db.run(
        `INSERT INTO sync_conflicts
           (id, entity_type, entity_id, field_summary, local_value_json, remote_value_json, winner, status, reminder_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
        [
          c.id,
          c.entityType,
          c.entityId,
          c.fieldSummary,
          JSON.stringify(c.localValue),
          JSON.stringify(c.remoteValue),
          c.winner,
          c.reminderId ?? null,
          c.createdAt
        ]
      );
      if (c.reminderId) {
        await this.reminderRepo.saveTask({
          id: c.reminderId,
          title: `\u26A0\uFE0F Sync Conflict: ${c.fieldSummary}`,
          sourceModule: "tasks",
          dueDate: today,
          dueTime: now.slice(11, 16),
          status: "Due",
          linkedRecordId: c.id,
          autoKey: `SYNC_CONFLICT_${c.id}`,
          notes: `Kept ${c.winner === "local" ? "Laptop" : "Mobile"} version automatically (${priorityMode}). Review in Settings \u2192 Sync & Devices.`,
          createdAt: now
        });
      }
    }
    const checksum = hashSyncObject(responsePayload.data);
    this.setMeta("last_sync_at", now);
    this.db.run(
      `INSERT INTO sync_logs
         (id, peer_name, peer_url, direction, pushed_count, pulled_count, conflicts_count, checksum, status, created_at)
       VALUES (?, ?, ?, 'two-way', ?, ?, ?, ?, 'SUCCESS', ?)`,
      [
        `SLOG_${Date.now().toString(36)}`,
        assignedPeerName,
        params.peerUrl || "LAN",
        pushedCount,
        pulledCount,
        detectedConflicts.length,
        checksum,
        now
      ]
    );
    return {
      success: true,
      isIncremental,
      syncCursor: now,
      summary: {
        pushedCount,
        pulledCount,
        conflictsCount: detectedConflicts.length,
        checksum,
        syncedAt: now
      },
      conflicts: detectedConflicts,
      authoritativeBackup: responsePayload
    };
  }
  async resolveConflict(conflictId, choice) {
    const row = this.db.get("SELECT * FROM sync_conflicts WHERE id = ?", [conflictId]);
    if (!row) throw new Error("Conflict record not found.");
    const chosen = JSON.parse(choice === "keep_local" ? row.local_value_json : row.remote_value_json);
    const current = await this.backupService.generateFullBackup();
    const d = current.data;
    const mapKey = {
      animal: { arrKey: "animals", match: (x) => x.id === row.entity_id },
      milk_daily: { arrKey: "milkDailyTotals", match: (x) => x.date === row.entity_id },
      milk_individual_daily: {
        arrKey: "milkIndividualDaily",
        match: (x) => `${x.date}__${x.animalId}` === row.entity_id
      },
      breeding: { arrKey: "breedingRecords", match: (x) => x.id === row.entity_id },
      health: { arrKey: "healthCases", match: (x) => x.id === row.entity_id },
      vaccination: { arrKey: "vaccinations", match: (x) => x.id === row.entity_id },
      feed: { arrKey: "feedTransactions", match: (x) => x.id === row.entity_id },
      inventory: { arrKey: "inventoryItems", match: (x) => x.id === row.entity_id },
      customer: { arrKey: "customers", match: (x) => x.id === row.entity_id },
      invoice: { arrKey: "invoices", match: (x) => x.id === row.entity_id },
      payment: { arrKey: "payments", match: (x) => x.id === row.entity_id },
      worker: { arrKey: "workers", match: (x) => x.id === row.entity_id },
      expense: { arrKey: "expenses", match: (x) => x.id === row.entity_id }
    };
    const target = mapKey[row.entity_type];
    if (target && Array.isArray(d[target.arrKey])) {
      d[target.arrKey] = [chosen, ...d[target.arrKey].filter((x) => !target.match(x))];
      await this.backupService.restoreFromBackup(current, { mode: "merge" });
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    this.db.run("UPDATE sync_conflicts SET status = 'resolved', resolved_at = ? WHERE id = ?", [now, conflictId]);
    if (row.reminder_id) {
      await this.reminderRepo.completeTask(row.reminder_id).catch(() => {
      });
    }
    return { success: true, conflictId, choice };
  }
};

// src/server/backupManager.ts
var import_fs3 = __toESM(require("fs"), 1);
var import_path3 = __toESM(require("path"), 1);

// src/server/logger.ts
var import_fs2 = __toESM(require("fs"), 1);
var import_path2 = __toESM(require("path"), 1);
var Logger = class {
  constructor() {
    this.logDir = import_path2.default.resolve(process.cwd(), "logs");
    if (!import_fs2.default.existsSync(this.logDir)) {
      try {
        import_fs2.default.mkdirSync(this.logDir, { recursive: true });
      } catch {
      }
    }
    const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    this.logFile = import_path2.default.join(this.logDir, `dairy_erp_${today}.log`);
  }
  write(level, message, context) {
    const timestamp = (/* @__PURE__ */ new Date()).toISOString();
    const ctxString = context ? ` | Context: ${JSON.stringify(context)}` : "";
    const line = `[${timestamp}] [${level}] ${message}${ctxString}
`;
    if (level === "ERROR") {
      console.error(line.trim());
    } else if (level === "WARN") {
      console.warn(line.trim());
    } else {
      console.log(line.trim());
    }
    try {
      import_fs2.default.appendFileSync(this.logFile, line);
    } catch {
    }
  }
  info(msg, ctx) {
    this.write("INFO", msg, ctx);
  }
  warn(msg, ctx) {
    this.write("WARN", msg, ctx);
  }
  error(msg, ctx) {
    this.write("ERROR", msg, ctx);
  }
  debug(msg, ctx) {
    this.write("DEBUG", msg, ctx);
  }
};
var logger = new Logger();

// src/server/backupManager.ts
var BackupManager = class {
  constructor(customDbPath, maxBackups = 7) {
    this.dbPath = customDbPath || import_path3.default.resolve(process.cwd(), "dairy_farm.sqlite");
    this.backupDir = import_path3.default.resolve(process.cwd(), "backups");
    this.maxBackups = maxBackups;
    if (!import_fs3.default.existsSync(this.backupDir)) {
      try {
        import_fs3.default.mkdirSync(this.backupDir, { recursive: true });
      } catch (err) {
        logger.error("Failed to create backups directory", err);
      }
    }
  }
  /**
   * Creates a timestamped snapshot of the live SQLite database file.
   */
  createSnapshot(reason = "auto") {
    if (!import_fs3.default.existsSync(this.dbPath)) {
      logger.warn(`Cannot snapshot non-existent database at: ${this.dbPath}`);
      return null;
    }
    try {
      const now = /* @__PURE__ */ new Date();
      const dateStr = now.toISOString().slice(0, 10);
      const timeStr = now.toTimeString().slice(0, 8).replace(/:/g, "-");
      const filename = `dairy_farm_${reason}_${dateStr}_${timeStr}.sqlite`;
      const targetPath = import_path3.default.join(this.backupDir, filename);
      import_fs3.default.copyFileSync(this.dbPath, targetPath);
      logger.info(`Automated backup snapshot created: ${filename}`);
      this.rotateBackups();
      return targetPath;
    } catch (err) {
      logger.error("Failed to create database snapshot", err);
      return null;
    }
  }
  /**
   * Retains only the most recent N backups (default: 7) to prevent disk bloat.
   */
  rotateBackups() {
    try {
      const files = import_fs3.default.readdirSync(this.backupDir).filter((f) => f.startsWith("dairy_farm_") && f.endsWith(".sqlite")).map((f) => {
        const filePath = import_path3.default.join(this.backupDir, f);
        const stats = import_fs3.default.statSync(filePath);
        return { name: f, path: filePath, time: stats.mtime.getTime() };
      }).sort((a, b) => b.time - a.time);
      if (files.length > this.maxBackups) {
        const toDelete = files.slice(this.maxBackups);
        for (const file of toDelete) {
          import_fs3.default.unlinkSync(file.path);
          logger.info(`Pruned old backup snapshot: ${file.name}`);
        }
      }
    } catch (err) {
      logger.warn("Failed during backup rotation", err);
    }
  }
  listBackups() {
    try {
      if (!import_fs3.default.existsSync(this.backupDir)) return [];
      return import_fs3.default.readdirSync(this.backupDir).filter((f) => f.endsWith(".sqlite")).map((f) => {
        const fullPath = import_path3.default.join(this.backupDir, f);
        const stats = import_fs3.default.statSync(fullPath);
        return {
          name: f,
          sizeBytes: stats.size,
          createdAt: stats.mtime.toISOString()
        };
      }).sort((a, b) => a.createdAt < b.createdAt ? 1 : -1);
    } catch (err) {
      logger.error("Error listing backups", err);
      return [];
    }
  }
};

// src/server/container.ts
var AppContainer = class {
  async init(customDbPath) {
    const dbPath = customDbPath || import_path4.default.resolve(process.cwd(), "dairy_farm.sqlite");
    logger.info(`Initializing SQLite database from path: ${dbPath}`);
    this.db = new SQLiteDatabase(dbPath);
    await this.db.init();
    this.backupManager = new BackupManager(dbPath);
    this.backupManager.createSnapshot("startup");
    const animalRepo = new SQLiteAnimalRepository(this.db);
    const milkRepo = new SQLiteMilkRepository(this.db);
    const feedRepo = new SQLiteFeedRepository(this.db);
    const inventoryRepo = new SQLiteInventoryRepository(this.db);
    const healthRepo = new SQLiteHealthRepository(this.db);
    const vaccineRepo = new SQLiteVaccinationRepository(this.db);
    const breedingRepo = new SQLiteBreedingRepository(this.db);
    const growthRepo = new SQLiteGrowthRepository(this.db);
    const customerRepo = new SQLiteCustomerRepository(this.db);
    const deliveryRepo = new SQLiteDeliveryRepository(this.db);
    const paymentRepo = new SQLitePaymentRepository(this.db);
    const workerRepo = new SQLiteWorkerRepository(this.db);
    const expenseRepo = new SQLiteExpenseRepository(this.db);
    const reminderRepo = new SQLiteReminderRepository(this.db);
    const settingsRepo = new SQLiteSettingsRepository(this.db);
    const auditRepo = new SQLiteAuditRepository(this.db);
    const attachmentRepo = new SQLiteAttachmentRepository(this.db);
    this.repos = {
      animal: animalRepo,
      milk: milkRepo,
      feed: feedRepo,
      inventory: inventoryRepo,
      health: healthRepo,
      vaccine: vaccineRepo,
      breeding: breedingRepo,
      growth: growthRepo,
      customer: customerRepo,
      delivery: deliveryRepo,
      payment: paymentRepo,
      worker: workerRepo,
      expense: expenseRepo,
      reminder: reminderRepo,
      settings: settingsRepo,
      audit: auditRepo,
      attachment: attachmentRepo
    };
    const animalService = new AnimalService(animalRepo, auditRepo, reminderRepo, healthRepo);
    const milkService = new MilkCalculationService(milkRepo, animalRepo, healthRepo, reminderRepo, auditRepo);
    const feedInventoryService = new FeedInventoryService(feedRepo, inventoryRepo, reminderRepo, auditRepo);
    const healthBreedingService = new HealthBreedingService(
      healthRepo,
      vaccineRepo,
      breedingRepo,
      growthRepo,
      animalRepo,
      reminderRepo,
      auditRepo,
      inventoryRepo,
      expenseRepo
    );
    const salesInvoiceService = new SalesInvoiceService(
      deliveryRepo,
      paymentRepo,
      customerRepo,
      workerRepo,
      expenseRepo,
      reminderRepo,
      auditRepo
    );
    const reminderService = new ReminderService(
      reminderRepo,
      milkRepo,
      inventoryRepo,
      deliveryRepo,
      vaccineRepo,
      breedingRepo,
      healthRepo,
      settingsRepo,
      animalRepo
    );
    const reportService = new ReportService(
      milkRepo,
      feedRepo,
      deliveryRepo,
      paymentRepo,
      expenseRepo,
      animalRepo,
      workerRepo
    );
    const auditBackupService = new AuditBackupService(
      animalRepo,
      milkRepo,
      feedRepo,
      inventoryRepo,
      healthRepo,
      vaccineRepo,
      breedingRepo,
      growthRepo,
      customerRepo,
      deliveryRepo,
      paymentRepo,
      workerRepo,
      expenseRepo,
      reminderRepo,
      settingsRepo,
      auditRepo
    );
    const csvService = new CsvDataService(this.db);
    const syncService = new SyncService(this.db, auditBackupService, reminderRepo);
    this.services = {
      animal: animalService,
      milk: milkService,
      feedInventory: feedInventoryService,
      healthBreeding: healthBreedingService,
      salesInvoice: salesInvoiceService,
      reminder: reminderService,
      report: reportService,
      auditBackup: auditBackupService,
      csv: csvService,
      sync: syncService
    };
    await reminderService.runStartupEvaluation();
  }
};

// src/server/app.ts
var import_express17 = __toESM(require("express"), 1);

// src/server/routes/index.ts
var import_express16 = require("express");

// src/server/routes/health.routes.ts
var import_express = require("express");
function createHealthRoutes() {
  const router = (0, import_express.Router)();
  router.get("/health", (_req, res) => {
    res.json({
      status: "ok",
      platform: "desktop",
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      uptime: process.uptime()
    });
  });
  return router;
}

// src/server/routes/animal.routes.ts
var import_express2 = require("express");
function createAnimalRoutes(container) {
  const router = (0, import_express2.Router)();
  const { animal: animalService } = container.services;
  router.get("/", async (req, res) => {
    try {
      const rawSex = req.query.sex;
      const rawStatus = req.query.status;
      const rawGroup = req.query.group;
      const sex = rawSex && rawSex !== "undefined" && rawSex !== "null" ? rawSex : void 0;
      const status = rawStatus && rawStatus !== "undefined" && rawStatus !== "null" ? rawStatus : void 0;
      const group = rawGroup && rawGroup !== "undefined" && rawGroup !== "null" ? rawGroup : void 0;
      const animals = await animalService.listAnimals({ sex, status, group });
      res.json(animals);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.get("/:id", async (req, res) => {
    try {
      const animal = await animalService.getAnimal(req.params.id);
      if (!animal) return res.status(404).json({ error: "Animal not found" });
      res.json(animal);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/", async (req, res) => {
    try {
      const saved = await animalService.registerAnimal(req.body);
      res.status(201).json(saved);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.put("/:id", async (req, res) => {
    try {
      const updated = await animalService.updateAnimal(req.params.id, req.body, req.body.reason);
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.delete("/:id", async (req, res) => {
    try {
      await container.repos.animal.purgeAnimalCompletely(req.params.id);
      res.json({ success: true, id: req.params.id });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.post("/:id/sold", async (req, res) => {
    try {
      const { saleDate, buyer, salePrice, notes } = req.body;
      const updated = await animalService.markSold(req.params.id, saleDate, buyer, salePrice, notes);
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.post("/:id/deceased", async (req, res) => {
    try {
      const { deathDate, deathReason, notes } = req.body;
      const updated = await animalService.markDeceased(req.params.id, deathDate, deathReason, notes);
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.get("/:id/timeline", async (req, res) => {
    try {
      const timeline = await animalService.getTimeline(req.params.id);
      res.json(timeline);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.delete("/:id/timeline/:histId", async (req, res) => {
    try {
      await container.repos.animal.deleteStatusHistory?.(req.params.histId);
      res.json({ success: true, id: req.params.histId });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.post("/bulk/group", async (req, res) => {
    try {
      const { animalIds, newGroup, reason } = req.body;
      const updated = await animalService.bulkUpdateGroup(animalIds, newGroup, reason);
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  return router;
}

// src/server/routes/milk.routes.ts
var import_express3 = require("express");
function createMilkRoutes(container) {
  const router = (0, import_express3.Router)();
  const { milk: milkRepo } = container.repos;
  const { milk: milkService } = container.services;
  router.get("/shifts", async (_req, res) => {
    try {
      const shifts = await milkRepo.getShifts();
      res.json(shifts);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/shifts", async (req, res) => {
    try {
      const saved = await milkRepo.saveShift(req.body);
      res.json(saved);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.delete("/shifts/:id", async (req, res) => {
    try {
      if (milkRepo.deleteShift) {
        await milkRepo.deleteShift(req.params.id);
      }
      res.json({ success: true });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.get("/total", async (req, res) => {
    try {
      const fromDate = req.query.fromDate;
      const toDate = req.query.toDate;
      const totals = await milkRepo.listDailyTotals(fromDate, toDate);
      res.json(totals);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.get("/daily", async (req, res) => {
    try {
      const fromDate = req.query.fromDate;
      const toDate = req.query.toDate;
      const totals = await milkRepo.listDailyTotals(fromDate, toDate);
      res.json(totals);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/total", async (req, res) => {
    try {
      const saved = await milkService.saveTotalMilk(req.body);
      res.json(saved);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.put("/daily/:date", async (req, res) => {
    try {
      const date = req.params.date;
      const existing = await milkRepo.findDailyTotal(date);
      const morning = Number(req.body.morningLitres ?? existing?.morningLitres ?? 0);
      const evening = Number(req.body.eveningLitres ?? existing?.eveningLitres ?? 0);
      const other = Number(req.body.otherLitres ?? existing?.otherLitres ?? 0);
      const total = Math.round((morning + evening + other) * 100) / 100;
      const updated = await milkRepo.upsertDailyTotal({
        date,
        totalLitres: total,
        morningLitres: morning,
        eveningLitres: evening,
        otherLitres: other,
        shiftBreakdown: { Morning: morning, Evening: evening, ...other > 0 ? { Other: other } : {} },
        avgFatPercent: req.body.avgFatPercent ?? existing?.avgFatPercent,
        avgLr: req.body.avgLr ?? existing?.avgLr,
        avgSnfPercent: req.body.avgSnfPercent ?? existing?.avgSnfPercent,
        calculatedRate: req.body.calculatedRate ?? existing?.calculatedRate,
        calculatedAmount: req.body.calculatedAmount ?? existing?.calculatedAmount,
        milkingCows: existing?.milkingCows ?? 0,
        mode: existing?.mode ?? "total",
        notes: req.body.notes ?? existing?.notes,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.put("/individual-daily", async (req, res) => {
    try {
      const { date, animalId, morningLitres, eveningLitres, otherLitres } = req.body;
      const morning = Number(morningLitres || 0);
      const evening = Number(eveningLitres || 0);
      const other = Number(otherLitres || 0);
      const total = Math.round((morning + evening + other) * 100) / 100;
      await milkRepo.upsertIndividualDailyBatch(date, [
        {
          date,
          animalId,
          totalLitres: total,
          morningLitres: morning,
          eveningLitres: evening,
          otherLitres: other,
          shiftBreakdown: { Morning: morning, Evening: evening, ...other > 0 ? { Other: other } : {} },
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        }
      ]);
      res.json({ success: true, date, animalId, totalLitres: total });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.post("/unlock", async (req, res) => {
    try {
      const { date, shift, reason } = req.body;
      const unlocked = await milkService.unlockShift(date, shift, reason);
      res.json(unlocked);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.get("/individual", async (req, res) => {
    try {
      const date = req.query.date;
      const entries = await milkRepo.listIndividualDaily(date);
      res.json(entries);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.get("/individual-daily", async (req, res) => {
    try {
      const date = req.query.date;
      const animalId = req.query.animalId;
      const entries = await milkRepo.listIndividualDaily(date, animalId);
      res.json(entries);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/individual", async (req, res) => {
    try {
      const { date, shift, entries, fatPercent, lr, snfPercent, calculatedRate, calculatedAmount } = req.body;
      const result = await milkService.saveIndividualShift({
        date,
        shift,
        entries,
        fatPercent,
        lr,
        snfPercent,
        calculatedRate,
        calculatedAmount
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.get("/history/:animalId", async (req, res) => {
    try {
      const history = await milkRepo.listAnimalDailyHistory(req.params.animalId);
      res.json(history);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.get("/animal-daily/:animalId", async (req, res) => {
    try {
      const limit = req.query.limit ? Number(req.query.limit) : 30;
      const history = await milkRepo.listAnimalDailyHistory(req.params.animalId, limit);
      res.json(history);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/revert", async (req, res) => {
    try {
      const result = await milkService.revertDailyEntry(req.body.auditId);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.post("/corrections", async (req, res) => {
    try {
      await milkRepo.recordCorrection(req.body);
      res.json({ success: true });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.delete("/daily/:date", async (req, res) => {
    try {
      await milkRepo.deleteDailyTotal?.(req.params.date);
      res.json({ success: true, date: req.params.date });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.delete("/individual-daily", async (req, res) => {
    try {
      const date = String(req.query.date || req.body?.date || "");
      const animalId = String(req.query.animalId || req.body?.animalId || "");
      if (!date || !animalId) return res.status(400).json({ error: "date and animalId are required" });
      await milkRepo.deleteIndividualDaily?.(date, animalId);
      res.json({ success: true, date, animalId });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.get("/allocations", async (req, res) => {
    try {
      const fromDate = req.query.fromDate;
      const toDate = req.query.toDate;
      const list = await milkRepo.listAllocations?.(fromDate, toDate) || [];
      res.json(list);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/allocations", async (req, res) => {
    try {
      const saved = await milkRepo.saveAllocation?.({
        id: req.body.id || `ALLOC_${req.body.date}`,
        date: req.body.date,
        calfLitres: Number(req.body.calfLitres || 0),
        farmUseLitres: Number(req.body.farmUseLitres || 0),
        notes: req.body.notes,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      res.json(saved);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.delete("/allocations/:date", async (req, res) => {
    try {
      await milkRepo.deleteAllocation?.(req.params.date);
      res.json({ success: true, date: req.params.date });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.get("/corrections", async (req, res) => {
    try {
      const date = req.query.date;
      const shift = req.query.shift;
      const records = await milkRepo.listCorrections(date, shift);
      res.json(records);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  return router;
}

// src/server/routes/feed.routes.ts
var import_express4 = require("express");
function createFeedRoutes(container) {
  const router = (0, import_express4.Router)();
  const { feed: feedRepo, animal: animalRepo } = container.repos;
  const { feedInventory: feedInventoryService } = container.services;
  router.get("/transactions", async (req, res) => {
    try {
      const rawFrom = req.query.fromDate;
      const rawTo = req.query.toDate;
      const rawGroup = req.query.group;
      const fromDate = rawFrom && rawFrom !== "undefined" && rawFrom !== "null" ? rawFrom : void 0;
      const toDate = rawTo && rawTo !== "undefined" && rawTo !== "null" ? rawTo : void 0;
      const group = rawGroup && rawGroup !== "undefined" && rawGroup !== "null" ? rawGroup : void 0;
      const txs = await feedRepo.listTransactions(fromDate, toDate, group);
      res.json(txs);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/transactions", async (req, res) => {
    try {
      const group = req.body.group;
      let cowCount = 0;
      if (group) {
        const animals = await animalRepo.listAll({ status: "Active", group });
        cowCount = animals.length;
      }
      const saved = await feedInventoryService.recordFeedConsumption({ ...req.body, cowCount });
      res.status(201).json(saved);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.put("/transactions/:id", async (req, res) => {
    try {
      const id = req.params.id;
      const group = req.body.group;
      let cowCount = req.body.cowCount;
      if (group && cowCount == null) {
        const animals = await animalRepo.listAll({ status: "Active", group });
        cowCount = animals.length;
      }
      const updated = await feedInventoryService.updateFeedConsumption(id, { ...req.body, cowCount });
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.delete("/transactions/:id", async (req, res) => {
    try {
      const id = req.params.id;
      await feedInventoryService.deleteFeedConsumption(id);
      res.json({ success: true });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  return router;
}

// src/server/routes/inventory.routes.ts
var import_express5 = require("express");
function createInventoryRoutes(container) {
  const router = (0, import_express5.Router)();
  const { inventory: inventoryRepo } = container.repos;
  const { feedInventory: feedInventoryService } = container.services;
  router.get("/items", async (_req, res) => {
    try {
      const items = await feedInventoryService.getInventoryStatus();
      res.json(items);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/items", async (req, res) => {
    try {
      const saved = await inventoryRepo.saveItem(req.body);
      res.status(201).json(saved);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.put("/items/:id", async (req, res) => {
    try {
      const existing = await inventoryRepo.findItemById(req.params.id);
      if (!existing) return res.status(404).json({ error: "Item not found" });
      const updated = await inventoryRepo.saveItem({
        ...existing,
        ...req.body,
        id: req.params.id
      });
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.delete("/items/:id", async (req, res) => {
    try {
      if (inventoryRepo.deleteItem) {
        await inventoryRepo.deleteItem(req.params.id);
      }
      res.json({ success: true, message: "Item deleted successfully." });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.delete("/categories/:category", async (req, res) => {
    try {
      if (inventoryRepo.deleteCategory) {
        await inventoryRepo.deleteCategory(req.params.category);
      }
      res.json({ success: true, message: `Category ${req.params.category} deleted successfully.` });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/transactions", async (req, res) => {
    try {
      const saved = await feedInventoryService.recordStockMovement(req.body);
      res.status(201).json(saved);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.get("/transactions", async (req, res) => {
    try {
      const itemId = req.query.itemId;
      const txs = await inventoryRepo.listTransactions(itemId);
      res.json(txs);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  return router;
}

// src/server/routes/healthCare.routes.ts
var import_express6 = require("express");
function createHealthCareRoutes(container) {
  const router = (0, import_express6.Router)();
  const { health: healthRepo, vaccine: vaccineRepo } = container.repos;
  const { healthBreeding: healthBreedingService } = container.services;
  router.get("/health/cases", async (req, res) => {
    try {
      const rawId = req.query.animalId;
      const rawStatus = req.query.status;
      const animalId = rawId && rawId !== "undefined" && rawId !== "null" ? rawId : void 0;
      const status = rawStatus && rawStatus !== "undefined" && rawStatus !== "null" ? rawStatus : void 0;
      const cases = await healthRepo.listCases({ animalId, status });
      res.json(cases);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/health/cases", async (req, res) => {
    try {
      const saved = await healthBreedingService.recordHealthCase(req.body);
      res.status(201).json(saved);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.put("/health/cases/:id", async (req, res) => {
    try {
      const updated = await healthBreedingService.updateHealthCase(req.params.id, req.body);
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.delete("/health/cases/:id", async (req, res) => {
    try {
      await healthRepo.deleteCase?.(req.params.id);
      res.json({ success: true, id: req.params.id });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.get("/vaccinations", async (req, res) => {
    try {
      const rawId = req.query.animalId;
      const animalId = rawId && rawId !== "undefined" && rawId !== "null" ? rawId : void 0;
      const list = await vaccineRepo.listRecords({ animalId });
      res.json(list);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/vaccinations", async (req, res) => {
    try {
      const saved = await healthBreedingService.recordVaccination(req.body);
      res.status(201).json(saved);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.put("/vaccinations/:id", async (req, res) => {
    try {
      const existing = (await vaccineRepo.listRecords()).find((v) => v.id === req.params.id);
      if (!existing) return res.status(404).json({ error: "Vaccination record not found" });
      const updated = await vaccineRepo.updateRecord({ ...existing, ...req.body, id: req.params.id });
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.delete("/vaccinations/:id", async (req, res) => {
    try {
      await vaccineRepo.deleteRecord?.(req.params.id);
      res.json({ success: true, id: req.params.id });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  return router;
}

// src/server/routes/breeding.routes.ts
var import_express7 = require("express");
function createBreedingRoutes(container) {
  const router = (0, import_express7.Router)();
  const { breeding: breedingRepo, growth: growthRepo } = container.repos;
  const { healthBreeding: healthBreedingService } = container.services;
  router.get("/breeding/records", async (req, res) => {
    try {
      const rawId = req.query.animalId;
      const animalId = rawId && rawId !== "undefined" && rawId !== "null" ? rawId : void 0;
      const records = await breedingRepo.listRecords(animalId);
      res.json(records);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/breeding/records", async (req, res) => {
    try {
      const saved = await healthBreedingService.recordBreedingEvent(req.body);
      res.status(201).json(saved);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.put("/breeding/records/:id", async (req, res) => {
    try {
      const existing = (await breedingRepo.listRecords()).find((r) => r.id === req.params.id);
      if (!existing) return res.status(404).json({ error: "Record not found" });
      const updated = await breedingRepo.updateRecord({
        ...existing,
        ...req.body,
        id: req.params.id
      });
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.delete("/breeding/records/:id", async (req, res) => {
    try {
      await breedingRepo.deleteRecord?.(req.params.id);
      res.json({ success: true, id: req.params.id });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.post("/breeding/calving", async (req, res) => {
    try {
      await healthBreedingService.recordCalvingWorkflow(req.body);
      res.status(201).json({ success: true });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.get("/growth/:animalId", async (req, res) => {
    try {
      const records = await growthRepo.listByAnimal(req.params.animalId);
      res.json(records);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/growth/:animalId", async (req, res) => {
    try {
      const saved = await healthBreedingService.recordGrowthMeasurement({
        animalId: req.params.animalId,
        date: req.body.date,
        weightKg: req.body.weightKg,
        notes: req.body.notes
      });
      res.status(201).json(saved);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.put("/growth/:id", async (req, res) => {
    try {
      const existing = (await growthRepo.listByAnimal()).find((g) => g.id === req.params.id);
      if (!existing) return res.status(404).json({ error: "Growth record not found" });
      const updated = await growthRepo.updateMeasurement?.({ ...existing, ...req.body, id: req.params.id });
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.delete("/growth/:id", async (req, res) => {
    try {
      await growthRepo.deleteMeasurement?.(req.params.id);
      res.json({ success: true, id: req.params.id });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  return router;
}

// src/server/routes/sales.routes.ts
var import_express8 = require("express");
function createSalesRoutes(container) {
  const router = (0, import_express8.Router)();
  const { customer: customerRepo, delivery: deliveryRepo, payment: paymentRepo } = container.repos;
  const { salesInvoice: salesInvoiceService } = container.services;
  router.get("/customers", async (_req, res) => {
    try {
      const list = await customerRepo.listAll();
      res.json(list);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/customers", async (req, res) => {
    try {
      const customer = {
        ...req.body,
        id: req.body.id || `CUST_${Date.now()}`,
        createdAt: req.body.createdAt || (/* @__PURE__ */ new Date()).toISOString()
      };
      const saved = await customerRepo.save(customer);
      res.status(201).json(saved);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.get("/deliveries", async (req, res) => {
    try {
      const rawFrom = req.query.fromDate;
      const rawTo = req.query.toDate;
      const rawCustomer = req.query.customerId;
      const fromDate = rawFrom && rawFrom !== "undefined" && rawFrom !== "null" ? rawFrom : void 0;
      const toDate = rawTo && rawTo !== "undefined" && rawTo !== "null" ? rawTo : void 0;
      const customerId = rawCustomer && rawCustomer !== "undefined" && rawCustomer !== "null" ? rawCustomer : void 0;
      const list = await deliveryRepo.listInvoices({ fromDate, toDate, customerId });
      res.json(list);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/deliveries", async (req, res) => {
    try {
      const invoice = await salesInvoiceService.createInvoice(req.body);
      res.status(201).json(invoice);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.put("/deliveries/:id", async (req, res) => {
    try {
      const existing = await deliveryRepo.findById(req.params.id);
      if (!existing) return res.status(404).json({ error: "Invoice not found" });
      const litres = req.body.litres != null ? Number(req.body.litres) : existing.litres;
      const ratePerL = req.body.ratePerL != null ? Number(req.body.ratePerL) : existing.ratePerL;
      const totalAmount = req.body.totalAmount != null ? Number(req.body.totalAmount) : Math.round(litres * ratePerL * 100) / 100;
      const paidAmount = req.body.paidAmount != null ? Number(req.body.paidAmount) : existing.paidAmount;
      const remainingBalance = Math.max(0, Math.round((totalAmount - paidAmount) * 100) / 100);
      const status = remainingBalance <= 0 ? "Paid" : paidAmount > 0 ? "Partially Paid" : "Pending";
      const updated = await deliveryRepo.saveInvoice({
        ...existing,
        ...req.body,
        id: req.params.id,
        litres,
        ratePerL,
        totalAmount,
        paidAmount,
        remainingBalance,
        status,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.delete("/deliveries/:id", async (req, res) => {
    try {
      await deliveryRepo.deleteInvoice?.(req.params.id);
      res.json({ success: true, id: req.params.id });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.post("/deliveries/:id/pay", async (req, res) => {
    try {
      const payment = await salesInvoiceService.recordPayment({
        invoiceId: req.params.id,
        ...req.body
      });
      res.status(201).json(payment);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.post("/deliveries/settle-batch", async (req, res) => {
    try {
      const settled = await salesInvoiceService.settlePendingInvoices(req.body);
      res.json(settled);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.get("/payments", async (_req, res) => {
    try {
      const list = await paymentRepo.listAll();
      res.json(list);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  return router;
}

// src/server/routes/worker.routes.ts
var import_express9 = require("express");
function createWorkerRoutes(container) {
  const router = (0, import_express9.Router)();
  const { worker: workerRepo } = container.repos;
  const { salesInvoice: salesInvoiceService } = container.services;
  router.get("/", async (_req, res) => {
    try {
      const list = await workerRepo.listWorkers();
      res.json(list);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/", async (req, res) => {
    try {
      const worker = {
        ...req.body,
        id: req.body.id || `WRK_${Date.now()}`,
        createdAt: req.body.createdAt || (/* @__PURE__ */ new Date()).toISOString()
      };
      const saved = await workerRepo.saveWorker(worker);
      res.status(201).json(saved);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.get("/:id/ledger", async (req, res) => {
    try {
      const ledger = await salesInvoiceService.getWorkerLedger(req.params.id);
      res.json(ledger);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/:id/transactions", async (req, res) => {
    try {
      const tx = await salesInvoiceService.recordWorkerTransaction({
        workerId: req.params.id,
        ...req.body
      });
      res.status(201).json(tx);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.delete("/:id", async (req, res) => {
    try {
      await workerRepo.deleteWorker(req.params.id);
      res.json({ success: true });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  return router;
}

// src/server/routes/finance.routes.ts
var import_express10 = require("express");
function createFinanceRoutes(container) {
  const router = (0, import_express10.Router)();
  const { expense: expenseRepo } = container.repos;
  const { salesInvoice: salesInvoiceService } = container.services;
  router.get("/expenses", async (req, res) => {
    try {
      const fromDate = req.query.fromDate;
      const toDate = req.query.toDate;
      const category = req.query.category;
      const list = await expenseRepo.listExpenses({ fromDate, toDate, category });
      res.json(list);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/expenses", async (req, res) => {
    try {
      const saved = await salesInvoiceService.recordExpense(req.body);
      res.status(201).json(saved);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.put("/expenses/:id", async (req, res) => {
    try {
      const id = req.params.id;
      const existing = expenseRepo.findExpenseById ? await expenseRepo.findExpenseById(id) : null;
      if (!existing) return res.status(404).json({ error: "Expense not found" });
      const updated = await expenseRepo.updateExpense({
        ...existing,
        ...req.body,
        id,
        amount: req.body.amount != null ? Number(req.body.amount) : existing.amount
      });
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.delete("/expenses/:id", async (req, res) => {
    try {
      const id = req.params.id;
      if (expenseRepo.deleteExpense) {
        await expenseRepo.deleteExpense(id);
      }
      res.json({ success: true });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  return router;
}

// src/server/routes/reminder.routes.ts
var import_express11 = require("express");
function createReminderRoutes(container) {
  const router = (0, import_express11.Router)();
  const { reminder: reminderRepo } = container.repos;
  const { reminder: reminderService } = container.services;
  router.get("/", async (req, res) => {
    try {
      await reminderService.syncTaskStatuses();
      const status = req.query.status;
      const tasks = await reminderRepo.listTasks(status);
      res.json(tasks);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/", async (req, res) => {
    try {
      const now = /* @__PURE__ */ new Date();
      const localDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      const localTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      const dueDate = req.body.dueDate || localDate;
      const dueTime = req.body.dueTime || "09:00";
      let computedStatus = req.body.status;
      if (!computedStatus) {
        if (dueDate < localDate) computedStatus = "Overdue";
        else if (dueDate === localDate && dueTime <= localTime) computedStatus = "Due";
        else computedStatus = "Scheduled";
      }
      const task = {
        ...req.body,
        id: req.body.id || `TASK_${Date.now()}`,
        dueDate,
        dueTime,
        status: computedStatus,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      const saved = await reminderRepo.saveTask(task);
      res.status(201).json(saved);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.post("/:id/complete", async (req, res) => {
    try {
      await reminderRepo.completeTask(req.params.id);
      res.json({ success: true });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.delete("/:id", async (req, res) => {
    try {
      await reminderRepo.deleteTask(req.params.id);
      res.json({ success: true });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.get("/notifications", async (_req, res) => {
    try {
      const summary = await reminderService.getNotificationCenterSummary();
      res.json(summary);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  return router;
}

// src/server/routes/report.routes.ts
var import_express12 = require("express");
function createReportRoutes(container) {
  const router = (0, import_express12.Router)();
  const { report: reportService } = container.services;
  router.get("/financial", async (req, res) => {
    try {
      const fromDate = req.query.fromDate || (/* @__PURE__ */ new Date()).toISOString().slice(0, 7) + "-01";
      const toDate = req.query.toDate || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
      const report = await reportService.generateFinancialReport(fromDate, toDate);
      res.json(report);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.get("/herd", async (_req, res) => {
    try {
      const stats = await reportService.getHerdStatistics();
      res.json(stats);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  return router;
}

// src/server/routes/settings.routes.ts
var import_express13 = require("express");
function createSettingsRoutes(container) {
  const router = (0, import_express13.Router)();
  const { settings: settingsRepo } = container.repos;
  const { auditBackup: auditBackupService } = container.services;
  router.get("/", async (_req, res) => {
    try {
      const settings = await settingsRepo.getSettings();
      res.json(settings);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/", async (req, res) => {
    try {
      const saved = await settingsRepo.saveSettings({
        ...req.body,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      res.json(saved);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.get("/groups", async (_req, res) => {
    try {
      const groups = await settingsRepo.getGroups();
      res.json(groups);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/groups", async (req, res) => {
    try {
      const { groups } = req.body;
      await settingsRepo.saveGroups(groups);
      res.json({ success: true, groups });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.get("/health", async (_req, res) => {
    try {
      const health = await auditBackupService.getDatabaseHealth();
      res.json(health);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  return router;
}

// src/server/routes/system.routes.ts
var import_express14 = require("express");
function createSystemRoutes(container) {
  const router = (0, import_express14.Router)();
  const { audit: auditRepo, attachment: attachmentRepo } = container.repos;
  const { auditBackup: auditBackupService, csv: csvService } = container.services;
  router.get("/audit", async (_req, res) => {
    try {
      const logs = await auditRepo.listLogs(100);
      res.json(logs);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.get("/backup/snapshots", (_req, res) => {
    try {
      const snapshots = container.backupManager.listBackups();
      res.json(snapshots);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.get("/backup/export", async (_req, res) => {
    try {
      const backup = await auditBackupService.generateFullBackup();
      res.setHeader("Content-Type", "application/json");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="dairy_farm_backup_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.json"`
      );
      res.send(JSON.stringify(backup, null, 2));
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/backup/validate", (req, res) => {
    try {
      const validation = auditBackupService.validateBackupFile(req.body);
      res.json(validation);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.post("/backup/restore", async (req, res) => {
    try {
      const payload = req.body?.payload ?? req.body;
      const mode = req.body?.mode === "replace" ? "replace" : "merge";
      const validation = auditBackupService.validateBackupFile(payload);
      if (!validation.isValid) {
        return res.status(400).json({
          error: "Backup file validation failed.",
          details: validation.errors
        });
      }
      const result = await auditBackupService.restoreFromBackup(payload, { mode });
      res.json({
        success: true,
        message: "Backup restored successfully.",
        restoredCounts: result.restoredCounts
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/csv/preview", (req, res) => {
    try {
      const { module: module2, text } = req.body;
      if (module2 === "ANIMALS") return res.json(csvService.previewAnimalsCsv(text));
      if (module2 === "MILK") return res.json(csvService.previewMilkCsv(text));
      return res.json(csvService.previewCustomersCsv(text));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.post("/csv/import", (req, res) => {
    try {
      const { preview, user } = req.body;
      const result = csvService.executeImport(preview, user);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.get("/csv/export/:module", (req, res) => {
    try {
      const { module: module2 } = req.params;
      let csv = "";
      if (module2 === "animals") csv = csvService.exportAnimalsCsv();
      else if (module2 === "milk") csv = csvService.exportMilkCsv();
      else return res.status(400).json({ error: "Unknown export module" });
      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", `attachment; filename="${module2}_export.csv"`);
      res.send(csv);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/attachments", async (req, res) => {
    try {
      const meta = await attachmentRepo.saveMetadata(req.body);
      res.json(meta);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.get("/attachments/:entityType/:entityId", async (req, res) => {
    try {
      const files = await attachmentRepo.getMetadata(req.params.entityType, req.params.entityId);
      res.json(files);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.delete("/attachments/:id", async (req, res) => {
    try {
      await attachmentRepo.deleteMetadata(req.params.id);
      res.json({ success: true });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.post("/system/reset-all-data", async (_req, res) => {
    try {
      const db = container.db;
      const protectedTables = /* @__PURE__ */ new Set([
        "schema_migrations",
        "farm_settings",
        "groups_list",
        "sqlite_sequence"
      ]);
      const rows = db.all(
        "SELECT name FROM sqlite_master WHERE type='table'"
      );
      const tables = rows.map((r) => r.name).filter((name) => !protectedTables.has(name));
      db.run("PRAGMA foreign_keys = OFF;");
      for (const t of tables) {
        try {
          db.run(`DELETE FROM "${t}";`);
        } catch (e) {
          console.warn(`Table ${t} clear warning:`, e);
        }
      }
      db.run("PRAGMA foreign_keys = ON;");
      try {
        db.exec("VACUUM;");
      } catch {
      }
      db.save();
      res.json({
        success: true,
        clearedTables: tables,
        message: "All system farm data has been completely erased."
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  return router;
}

// src/server/routes/sync.routes.ts
var import_express15 = require("express");
var import_os = __toESM(require("os"), 1);
function getLanUrls(port) {
  const preferred = [];
  const others = [];
  const nets = import_os.default.networkInterfaces();
  for (const name of Object.keys(nets)) {
    const lower = name.toLowerCase();
    const isVirtual = lower.includes("vethernet") || lower.includes("virtualbox") || lower.includes("vmware") || lower.includes("wsl") || lower.includes("tailscale") || lower.includes("zerotier") || lower.includes("hamachi") || lower.includes("docker") || lower.includes("bluetooth");
    for (const net of nets[name] || []) {
      if (net.family === "IPv4" && !net.internal && !net.address.startsWith("169.254.")) {
        const url = `http://${net.address}:${port}`;
        if (!isVirtual && (lower.includes("wi-fi") || lower.includes("wlan") || lower.includes("wireless"))) {
          preferred.unshift(url);
        } else if (!isVirtual) {
          preferred.push(url);
        } else {
          others.push(url);
        }
      }
    }
  }
  return [...preferred, ...others];
}
function createSyncRoutes(container) {
  const router = (0, import_express15.Router)();
  const { sync: syncService } = container.services;
  router.get("/info", (_req, res) => {
    try {
      const port = Number(process.env.PORT) || 3001;
      const identity = syncService.ensureIdentity();
      res.json({
        ...identity,
        schemaVersion: 10,
        dataVersion: getLastLocalDbMutationAt(),
        lanUrls: getLanUrls(port)
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.get("/events", (req, res) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();
    let lastVersion = getLastLocalDbMutationAt();
    res.write(`data: ${JSON.stringify({ dataVersion: lastVersion })}

`);
    const timer = setInterval(() => {
      const currentVersion = getLastLocalDbMutationAt();
      if (currentVersion !== lastVersion) {
        lastVersion = currentVersion;
        res.write(`data: ${JSON.stringify({ dataVersion: currentVersion })}

`);
      }
    }, 1500);
    req.on("close", () => {
      clearInterval(timer);
    });
  });
  router.put("/config", (req, res) => {
    try {
      const updated = syncService.updateConfig(req.body || {});
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.get("/conflicts", (req, res) => {
    try {
      const status = req.query.status;
      res.json(syncService.listConflicts(status));
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/conflicts/:id/resolve", async (req, res) => {
    try {
      const choice = req.body?.choice === "keep_remote" ? "keep_remote" : "keep_local";
      const result = await syncService.resolveConflict(req.params.id, choice);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.get("/logs", (_req, res) => {
    try {
      res.json(syncService.listLogs(30));
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.get("/devices", (_req, res) => {
    try {
      res.json(syncService.listDevices());
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/request-pair", (req, res) => {
    try {
      const { deviceId, deviceName, pin } = req.body || {};
      if (!deviceId) return res.status(400).json({ error: "deviceId is required" });
      const result = syncService.requestPair({ deviceId, deviceName, pin });
      res.json(result);
    } catch (err) {
      const statusCode = err.message?.includes("PIN") ? 401 : 400;
      res.status(statusCode).json({ error: err.message });
    }
  });
  router.post("/devices/:id/approve", (req, res) => {
    try {
      const { customName, priority } = req.body || {};
      res.json(syncService.approveDevice(req.params.id, customName, priority));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.post("/devices/:id/reject", (req, res) => {
    try {
      res.json(syncService.rejectDevice(req.params.id));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.delete("/devices/:id", (req, res) => {
    try {
      res.json(syncService.deleteDevice(req.params.id));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  router.delete("/conflicts", (_req, res) => {
    try {
      res.json(syncService.clearAllConflicts());
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  let lastPreSyncAt = 0;
  router.post("/exchange", async (req, res) => {
    try {
      const { pin, deviceId, peerName, peerUrl, payload, since } = req.body || {};
      const d = payload?.data || {};
      const hasIncomingRecords = [
        "animals",
        "milkDailyTotals",
        "milkIndividualDaily",
        "milkTotals",
        "milkIndividuals",
        "feedTransactions",
        "inventoryItems",
        "inventoryTransactions",
        "healthCases",
        "vaccinations",
        "breedingRecords",
        "growthMeasurements",
        "customers",
        "invoices",
        "payments",
        "workers",
        "workerTransactions",
        "expenses",
        "reminders"
      ].some((k) => Array.isArray(d[k]) && d[k].length > 0);
      if (hasIncomingRecords && Date.now() - lastPreSyncAt > 6e4) {
        lastPreSyncAt = Date.now();
        try {
          container.backupManager.createBackup?.("pre_sync") ?? container.backupManager.createSnapshot?.("pre_sync");
        } catch {
        }
      }
      const result = await syncService.exchange({ pin, deviceId, peerName, peerUrl, payload, since });
      res.json({ ...result, dataVersion: getLastLocalDbMutationAt() });
    } catch (err) {
      const statusCode = err.message?.includes("PIN") ? 401 : err.message?.includes("approval") || err.message?.includes("rejected") ? 403 : 400;
      res.status(statusCode).json({ error: err.message });
    }
  });
  return router;
}

// src/server/routes/index.ts
function createApiRouter(container) {
  const router = (0, import_express16.Router)();
  router.use(createHealthRoutes());
  router.use("/animals", createAnimalRoutes(container));
  router.use("/milk", createMilkRoutes(container));
  router.use("/feed", createFeedRoutes(container));
  router.use("/inventory", createInventoryRoutes(container));
  router.use(createHealthCareRoutes(container));
  router.use(createBreedingRoutes(container));
  router.use(createSalesRoutes(container));
  router.use("/workers", createWorkerRoutes(container));
  router.use(createFinanceRoutes(container));
  router.use("/reminders", createReminderRoutes(container));
  router.use("/reports", createReportRoutes(container));
  router.use("/settings", createSettingsRoutes(container));
  router.use(createSystemRoutes(container));
  router.use("/sync", createSyncRoutes(container));
  return router;
}

// src/server/middleware/errorHandler.ts
function errorHandler(err, req, res, _next) {
  logger.error(`API Error on ${req.method} ${req.url}: ${err.message}`, {
    stack: err.stack,
    params: req.params,
    query: req.query
  });
  const status = err.status || err.statusCode || 500;
  res.status(status).json({
    error: err.message || "Internal Server Error",
    ...process.env.NODE_ENV !== "production" ? { stack: err.stack } : {}
  });
}

// src/server/app.ts
function createApp(container) {
  const app = (0, import_express17.default)();
  app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    res.header("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With");
    res.header("Access-Control-Allow-Private-Network", "true");
    if (req.method === "OPTIONS") {
      return res.sendStatus(204);
    }
    next();
  });
  app.use(import_express17.default.json({ limit: "50mb" }));
  app.use(import_express17.default.urlencoded({ extended: true, limit: "50mb" }));
  app.use("/api", createApiRouter(container));
  app.use(errorHandler);
  return app;
}

// server.ts
var import_meta = {};
var _filename = typeof __filename !== "undefined" ? __filename : (0, import_url.fileURLToPath)(import_meta.url);
var _dirname = typeof __dirname !== "undefined" ? __dirname : import_path5.default.dirname(_filename);
async function startServer() {
  const PORT = Number(process.env.PORT) || 3001;
  const container = new AppContainer();
  await container.init();
  logger.info("SQLite database initialized & verified.");
  const app = createApp(container);
  app.get("/sql-wasm.wasm", (_req, res) => {
    const wasmPaths = [
      import_path5.default.resolve(_dirname, "public", "sql-wasm.wasm"),
      import_path5.default.resolve(_dirname, "dist", "sql-wasm.wasm"),
      import_path5.default.resolve(_dirname, "node_modules", "sql.js", "dist", "sql-wasm.wasm")
    ];
    for (const p of wasmPaths) {
      if (import_fs4.default.existsSync(p)) {
        res.type("application/wasm");
        return res.sendFile(p);
      }
    }
    res.status(404).send("sql-wasm.wasm not found");
  });
  const distPath = import_path5.default.resolve(_dirname, "dist");
  const hasDist = import_fs4.default.existsSync(import_path5.default.resolve(distPath, "index.html"));
  const isViteDev = process.env.VITE_DEV === "true" || process.env.NODE_ENV === "development" && !hasDist;
  if (isViteDev) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
    app.use("*", async (req, res, next) => {
      try {
        const url = req.originalUrl;
        let template = import_fs4.default.readFileSync(import_path5.default.resolve(_dirname, "index.html"), "utf-8");
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ "Content-Type": "text/html" }).end(template);
      } catch (e) {
        vite.ssrFixStacktrace(e);
        next(e);
      }
    });
  } else {
    app.use(import_express18.default.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(import_path5.default.resolve(distPath, "index.html"));
    });
  }
  const server = app.listen(PORT, "0.0.0.0", () => {
    logger.info(`Dairy Farm ERP Desktop backend running at http://localhost:${PORT}`);
  });
  const shutdown = () => {
    logger.info("Stopping Dairy Farm ERP server...");
    container.db.save();
    server.close(() => {
      logger.info("Server stopped cleanly.");
      process.exit(0);
    });
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  return server;
}
var isDirectRun = process.argv[1] && import_path5.default.resolve(process.argv[1]) === _filename;
if (isDirectRun || !process.argv[1]) {
  startServer().catch((err) => {
    logger.error("Fatal error starting Dairy Farm ERP server:", err);
    process.exit(1);
  });
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  startServer
});
