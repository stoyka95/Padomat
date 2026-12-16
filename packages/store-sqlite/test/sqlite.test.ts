import { SqliteNameStore } from '@padomat/store-sqlite';
import { runNameStoreContractTests } from '@padomat/core/test/store-contract';

runNameStoreContractTests('SqliteNameStore', async () => {
  const store = new SqliteNameStore(':memory:');
  return {
    store,
    cleanup: () => store.close(),
  };
});
