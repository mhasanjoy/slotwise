#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/00ec80d49c8fba2c72829652a90987e3e25edce25a7b1572138aa4a7fd3bac91/contract';
import startContract from '../../snapshots/00ec80d49c8fba2c72829652a90987e3e25edce25a7b1572138aa4a7fd3bac91/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/cde32c688efe2a2cad893c33ccef99f88cba289b0c5f802b05882f53c85c0fc3/contract';
import endContract from '../../snapshots/cde32c688efe2a2cad893c33ccef99f88cba289b0c5f802b05882f53c85c0fc3/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'roles',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('isSystem', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'roles',
        constraint: 'roles_name_key',
        columns: ['name'],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
