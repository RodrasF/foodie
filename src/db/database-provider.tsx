import {
  SQLiteProvider,
  useSQLiteContext,
  type SQLiteDatabase,
} from 'expo-sqlite';
import React, { createContext, useMemo } from 'react';

import {
  createExpoSqlDriver,
  createFoodieRepositories,
  initializeFoodieDatabase,
  type FoodieRepositories,
} from './index';

export const FOODIE_DATABASE_NAME = 'foodie.db';

const FoodieDbContext = createContext<FoodieRepositories | null>(null);

async function initExpoDatabase(db: SQLiteDatabase): Promise<void> {
  const driver = createExpoSqlDriver(db);
  await initializeFoodieDatabase(driver);
}

function RepositoriesBridge({ children }: { children: React.ReactNode }) {
  const sqliteDb = useSQLiteContext();
  const repositories = useMemo(
    () => createFoodieRepositories(createExpoSqlDriver(sqliteDb)),
    [sqliteDb],
  );

  return <FoodieDbContext value={repositories}>{children}</FoodieDbContext>;
}

export function DatabaseProvider({ children }: { children: React.ReactNode }) {
  return (
    <SQLiteProvider
      databaseName={FOODIE_DATABASE_NAME}
      onInit={initExpoDatabase}
    >
      <RepositoriesBridge>{children}</RepositoriesBridge>
    </SQLiteProvider>
  );
}

export function useFoodieDb(): FoodieRepositories {
  const context = React.use(FoodieDbContext);
  if (!context) {
    throw new Error('useFoodieDb must be used inside DatabaseProvider');
  }
  return context;
}
