#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/30d34a357d346072c1883763e95953d5684de5d11cca7ddf04da9ae0040ca515/contract';
import startContract from '../../snapshots/30d34a357d346072c1883763e95953d5684de5d11cca7ddf04da9ae0040ca515/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/c2751d0747f46a886c6be11e9341383c6aae179407b4f286573451b7fa85d6a2/contract';
import endContract from '../../snapshots/c2751d0747f46a886c6be11e9341383c6aae179407b4f286573451b7fa85d6a2/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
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
        table: 'user_tokens',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('expiresAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('tokenHash', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('usedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('userId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'user_tokens_type_check_5a4470d6',
            sql`"type" IN ('EMAIL_VERIFICATION', 'PASSWORD_RESET')`,
          ),
        ],
      }),
      this.addColumn({
        schema: 'public',
        table: 'users',
        column: col('emailVerifiedAt', 'timestamptz(3)', {
          codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
        }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'user_tokens',
        constraint: 'user_tokens_tokenHash_key',
        columns: ['tokenHash'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'user_tokens',
        index: 'user_tokens_expiresAt_idx_6b6b8c10',
        columns: ['expiresAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'user_tokens',
        index: 'user_tokens_userId_idx_a489d58a',
        columns: ['userId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'user_tokens',
        index: 'user_tokens_userId_type_idx_59b0b5ce',
        columns: ['userId', 'type'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'user_tokens',
        foreignKey: {
          name: 'user_tokens_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
