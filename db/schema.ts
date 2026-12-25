import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core'
export const hearts = sqliteTable(
  'hearts',
  {
    code: text('code').primaryKey(),
    revision: integer('revision').notNull(),
    expires: integer('expires').notNull(),
    value: text('value').notNull(),
  },
  (table) => [index('hearts_expiry').on(table.expires)],
)
