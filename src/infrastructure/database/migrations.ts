/**
 * Versioned Database Migrations Engine for Dairy Farm ERP
 * Executes migrations incrementally and records applied version in `schema_migrations`.
 * Never requires uninstall/reinstall to upgrade database schema.
 */

import { IDatabaseAdapter } from '../platform/interfaces.ts';

export interface Migration {
  version: number;
  name: string;
  up: (db: IDatabaseAdapter) => void;
}

export const migrations: Migration[] = [
  {
    version: 1,
    name: '001_initial_schema',
    up: (db: IDatabaseAdapter) => {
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

      // Seed default settings so getSettings() never throws on a fresh install
      const seedNow = new Date().toISOString();
      db.run(
        `INSERT OR IGNORE INTO farm_settings (
          id, farm_name, farm_address, phone, email, currency, date_format, time_format,
          weight_unit, milk_unit, feed_unit, timezone, default_payment_terms_days,
          default_milk_shifts, reminder_minutes, low_stock_horizon_days, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          'DEFAULT_SETTINGS', 'My Dairy Farm', '', '', '', 'PKR',
          'YYYY-MM-DD', '24h', 'KG', 'Litres', 'Maund', 'UTC+5',
          7, JSON.stringify(['Morning', 'Evening']), 30, 4, seedNow,
        ]
      );
      db.run(
        'INSERT OR IGNORE INTO milk_shifts (id, name, start_time, end_time, active, reminder_minutes) VALUES (?, ?, ?, ?, ?, ?)',
        ['SHIFT_MOR', 'Morning', '06:00', '08:00', 1, 30]
      );
      db.run(
        'INSERT OR IGNORE INTO milk_shifts (id, name, start_time, end_time, active, reminder_minutes) VALUES (?, ?, ?, ?, ?, ?)',
        ['SHIFT_EVE', 'Evening', '18:00', '20:30', 1, 30]
      );
    },
  },
  {
    version: 2,
    name: '002_performance_indexes',
    up: (db: IDatabaseAdapter) => {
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
    },
  },
  {
    version: 3,
    name: '003_milk_corrections_audit',
    up: (_db: IDatabaseAdapter) => {
      // Deprecated waste table removed
    },
  },
  {
    version: 4,
    name: '004_feed_cow_count',
    up: (db: IDatabaseAdapter) => {
      // Catch error in case it already exists somehow, or just try to add column
      try {
        db.exec(`ALTER TABLE feed_transactions ADD COLUMN cow_count INTEGER DEFAULT 0;`);
      } catch (err) {
        console.log('Column cow_count may already exist');
      }
    },
  },
  {
    version: 5,
    name: '005_inventory_weighted_cost',
    up: (db: IDatabaseAdapter) => {
      try {
        db.exec(`ALTER TABLE inventory_items ADD COLUMN unit_cost REAL DEFAULT 0;`);
      } catch (err) {
        console.log('Column unit_cost may already exist');
      }
      try {
        db.exec(`ALTER TABLE inventory_items ADD COLUMN total_value REAL DEFAULT 0;`);
      } catch (err) {
        console.log('Column total_value may already exist');
      }
    },
  },
  {
    version: 6,
    name: '006_cleanup_waste_and_unique_tags',
    up: (db: IDatabaseAdapter) => {
      // Drop redundant/waste tables on existing databases
      db.exec(`
        DROP TABLE IF EXISTS animal_identifiers;
        DROP TABLE IF EXISTS status_history;
        DROP TABLE IF EXISTS audit_logs;
        DROP TABLE IF EXISTS milk_corrections_audit;
      `);
      // Enforce unique case-insensitive tag1 at database level
      try {
        db.exec(`
          CREATE UNIQUE INDEX IF NOT EXISTS idx_animals_unique_tag1
          ON animals(UPPER(tag1))
          WHERE tag1 IS NOT NULL AND TRIM(tag1) != '';
        `);
      } catch (err) {
        console.warn('Could not create unique tag1 index (existing duplicate tags may exist):', err);
      }
    },
  },
  {
    version: 7,
    name: '007_daily_grain_architecture',
    up: (db: IDatabaseAdapter) => {
      // ── Create new daily-grain milk tables ───────────────────────────────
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

      // ── Migrate existing shift-based data into new daily-grain tables ────
      try {
        db.exec(`
          -- Aggregate milk_total_entries (shift rows) → milk_daily_totals (one row per day)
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
        console.warn('[Migration 007] milk_total_entries migration skipped (may not exist):', e);
      }

      try {
        db.exec(`
          -- Aggregate milk_individual_entries (shift rows) → milk_individual_daily (one row per day+animal)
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
        console.warn('[Migration 007] milk_individual_entries migration skipped (may not exist):', e);
      }

      console.log('[Migration 007] Daily-grain architecture applied. Existing data migrated to daily tables.');
    },
  },
  {
    version: 8,
    name: '008_shift_breakdown_json',
    up: (db: IDatabaseAdapter) => {
      try {
        db.exec('ALTER TABLE milk_daily_totals ADD COLUMN shift_breakdown TEXT;');
      } catch {
        // Column may already exist
      }
      try {
        db.exec('ALTER TABLE milk_individual_daily ADD COLUMN shift_breakdown TEXT;');
      } catch {
        // Column may already exist
      }
      console.log('[Migration 008] shift_breakdown JSON column added to daily milk tables.');
    },
  },
  {
    version: 9,
    name: '009_formulas_lr_animal_name',
    up: (db: IDatabaseAdapter) => {
      const safeAlter = (sql: string) => {
        try {
          db.exec(sql);
        } catch {
          // Column may already exist
        }
      };
      safeAlter('ALTER TABLE animals ADD COLUMN name TEXT;');
      safeAlter('ALTER TABLE animals ADD COLUMN origin TEXT;');
      safeAlter('ALTER TABLE farm_settings ADD COLUMN milk_formulas_json TEXT;');
      safeAlter('ALTER TABLE milk_daily_totals ADD COLUMN avg_lr REAL;');
      safeAlter('ALTER TABLE milk_daily_totals ADD COLUMN calculated_rate REAL;');
      safeAlter('ALTER TABLE milk_daily_totals ADD COLUMN calculated_amount REAL;');
      safeAlter('ALTER TABLE milk_individual_daily ADD COLUMN avg_lr REAL;');
      safeAlter('ALTER TABLE milk_individual_daily ADD COLUMN calculated_rate REAL;');
      safeAlter('ALTER TABLE milk_individual_daily ADD COLUMN calculated_amount REAL;');
      safeAlter('ALTER TABLE milk_total_entries ADD COLUMN lr REAL;');
      safeAlter('ALTER TABLE milk_total_entries ADD COLUMN calculated_rate REAL;');
      safeAlter('ALTER TABLE milk_total_entries ADD COLUMN calculated_amount REAL;');
      safeAlter('ALTER TABLE milk_individual_entries ADD COLUMN lr REAL;');
      safeAlter('ALTER TABLE milk_individual_entries ADD COLUMN calculated_rate REAL;');
      safeAlter('ALTER TABLE milk_individual_entries ADD COLUMN calculated_amount REAL;');
      console.log('[Migration 009] Added animal name/origin, milk LR/rate/amount, and settings formula config.');
    },
  },
  {
    version: 10,
    name: '010_sync_system',
    up: (db: IDatabaseAdapter) => {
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
      console.log('[Migration 010] Created sync_meta, sync_conflicts, and sync_logs tables.');
    },
  },
  {
    version: 11,
    name: '011_lactation_and_breeding_company',
    up: (db: IDatabaseAdapter) => {
      try {
        db.exec('ALTER TABLE animals ADD COLUMN lactation_number INTEGER DEFAULT 1;');
      } catch {
        // Column already exists
      }
      try {
        db.exec('ALTER TABLE breeding_records ADD COLUMN company_name TEXT;');
      } catch {
        // Column already exists
      }
      console.log('[Migration 011] Added lactation_number to animals and company_name to breeding_records.');
    },
  },
  {
    version: 12,
    name: '012_milk_allocations_breeding_lifecycle_sync_deletions',
    up: (db: IDatabaseAdapter) => {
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
        db.exec('ALTER TABLE breeding_records ADD COLUMN repeat_count INTEGER DEFAULT 0;');
      } catch {}
      try {
        db.exec('ALTER TABLE breeding_records ADD COLUMN expected_check_date TEXT;');
      } catch {}
      console.log('[Migration 012] Added milk_allocations, sync_deletions, repeat_count & expected_check_date.');
    },
  },
  {
    version: 13,
    name: '013_animal_semen_name',
    up: (db: IDatabaseAdapter) => {
      try {
        db.exec('ALTER TABLE animals ADD COLUMN semen_name TEXT;');
      } catch {}
      console.log('[Migration 013] Added semen_name to animals.');
    },
  },
  {
    version: 14,
    name: '014_sync_reliability_updated_at',
    up: (db: IDatabaseAdapter) => {
      const tables = [
        'feed_transactions',
        'expenses',
        'vaccinations',
        'breeding_records',
        'growth_measurements',
        'customers',
        'invoices',
        'payments',
        'workers',
        'worker_transactions',
        'farm_tasks',
      ];
      for (const tbl of tables) {
        try {
          db.exec(`ALTER TABLE ${tbl} ADD COLUMN updated_at TEXT;`);
        } catch {
          // Column may already exist
        }
        try {
          db.exec(`UPDATE ${tbl} SET updated_at = COALESCE(updated_at, created_at, datetime('now')) WHERE updated_at IS NULL;`);
        } catch {}
      }
      console.log('[Migration 014] Added updated_at sync cursors across all operational tables.');
    },
  },
];
export class MigrationRunner {
  static runMigrations(db: IDatabaseAdapter): void {
    db.exec(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );
    `);

    const appliedRows = db.all<{ version: number }>('SELECT version FROM schema_migrations ORDER BY version ASC');
    const appliedVersions = new Set(appliedRows.map(r => r.version));

    for (const m of migrations) {
      if (!appliedVersions.has(m.version)) {
        console.log(`Applying migration ${m.version}: ${m.name}`);
        m.up(db);
        db.run('INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)', [
          m.version,
          m.name,
          new Date().toISOString(),
        ]);
        console.log(`✓ Migration ${m.version} applied.`);
      }
    }
  }
}
