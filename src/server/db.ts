import pg from "pg";

export type Db = Pick<pg.ClientBase, "query">;

const shared = globalThis as unknown as { catracaPool?: pg.Pool };

function getPool(): pg.Pool {
  if (!shared.catracaPool) {
    shared.catracaPool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 20 });
    // Sem ouvinte, a queda de uma conexão ociosa derrubaria o processo.
    shared.catracaPool.on("error", (error) =>
      console.error("conexão ociosa com o banco caiu:", error.message),
    );
  }
  return shared.catracaPool;
}

/** O PostgreSQL recusa o byte nulo em texto. Trocado, o valor só deixa de encontrar registros. */
const withoutNull = (param: unknown) =>
  typeof param === "string" ? param.replaceAll("\0", "\uFFFD") : param;

export async function query<T extends pg.QueryResultRow>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await getPool().query<T>(sql, params.map(withoutNull))).rows;
}

export async function withTransaction<T>(work: (tx: Db) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  let failure: Error | undefined;
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch((rollbackError: Error) => {
      failure = rollbackError;
    });
    throw error;
  } finally {
    client.release(failure);
  }
}

export async function closePool(): Promise<void> {
  await shared.catracaPool?.end();
  shared.catracaPool = undefined;
}
