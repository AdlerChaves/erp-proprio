import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Uma linha do extrato passa a poder ser explicada por várias movimentações (cliente que paga vários serviços
 * numa só transferência): a ligação sai de linhas_extrato.movimentacao_id e vai para movimentacoes_bancarias.linha_extrato_id.
 * As conciliações já feitas são preservadas.
 */
export class ConciliacaoVariasContas1793800000000 implements MigrationInterface {
  name = 'ConciliacaoVariasContas1793800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "movimentacoes_bancarias" ADD "linha_extrato_id" uuid`);
    await queryRunner.query(
      `UPDATE "movimentacoes_bancarias" m SET "linha_extrato_id" = l."id" FROM "linhas_extrato" l WHERE l."movimentacao_id" = m."id"`,
    );
    await queryRunner.query(`CREATE INDEX "IDX_movimentacoes_bancarias_linha_extrato" ON "movimentacoes_bancarias" ("linha_extrato_id")`);
    await queryRunner.query(
      `ALTER TABLE "movimentacoes_bancarias" ADD CONSTRAINT "FK_movimentacoes_bancarias_linha_extrato" FOREIGN KEY ("linha_extrato_id") REFERENCES "linhas_extrato"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(`ALTER TABLE "linhas_extrato" DROP CONSTRAINT "FK_linhas_extrato_movimentacao"`);
    await queryRunner.query(`DROP INDEX "public"."UQ_linhas_extrato_movimentacao"`);
    await queryRunner.query(`ALTER TABLE "linhas_extrato" DROP COLUMN "movimentacao_id"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "linhas_extrato" ADD "movimentacao_id" uuid`);
    // Linhas com várias movimentações não cabem no modelo antigo: ficam com uma delas.
    await queryRunner.query(
      `UPDATE "linhas_extrato" l SET "movimentacao_id" = (SELECT m."id" FROM "movimentacoes_bancarias" m WHERE m."linha_extrato_id" = l."id" ORDER BY m."criado_em" LIMIT 1)`,
    );
    await queryRunner.query(`CREATE UNIQUE INDEX "UQ_linhas_extrato_movimentacao" ON "linhas_extrato" ("movimentacao_id")`);
    await queryRunner.query(
      `ALTER TABLE "linhas_extrato" ADD CONSTRAINT "FK_linhas_extrato_movimentacao" FOREIGN KEY ("movimentacao_id") REFERENCES "movimentacoes_bancarias"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(`ALTER TABLE "movimentacoes_bancarias" DROP CONSTRAINT "FK_movimentacoes_bancarias_linha_extrato"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_movimentacoes_bancarias_linha_extrato"`);
    await queryRunner.query(`ALTER TABLE "movimentacoes_bancarias" DROP COLUMN "linha_extrato_id"`);
  }
}
