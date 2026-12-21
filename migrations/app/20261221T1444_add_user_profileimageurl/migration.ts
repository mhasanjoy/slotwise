#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/00ec80d49c8fba2c72829652a90987e3e25edce25a7b1572138aa4a7fd3bac91/contract';
import endContract from '../../snapshots/00ec80d49c8fba2c72829652a90987e3e25edce25a7b1572138aa4a7fd3bac91/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/0b38defb1efb99869a635595c8421ff75d2096962c014a861c5a13d3305c96b7/contract';
import startContract from '../../snapshots/0b38defb1efb99869a635595c8421ff75d2096962c014a861c5a13d3305c96b7/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      ...this.renameColumn({
        schema: 'public',
        table: 'users',
        column: 'password',
        to: 'passwordHash',
      }),
      this.dropCheckConstraint({
        schema: 'public',
        table: 'users',
        constraint: 'users_role_check_5b1978b5',
      }),
      this.dropColumn({ schema: 'public', table: 'users', column: 'role' }),
      this.addColumn({
        schema: 'public',
        table: 'users',
        column: col('profileImageUrl', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.createIndex({
        schema: 'public',
        table: 'refresh_tokens',
        index: 'refresh_tokens_expiresAt_idx_6b6b8c10',
        columns: ['expiresAt'],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
