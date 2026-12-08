import { beforeEach, describe, expect, it } from "vitest";

import { type KeyValueStorage, LocalUserDataStore, searchQueryKey, USER_DATA_KEY_PREFIX } from "./local-store";
import { describeUserDataStoreContract, searchRequest, testStoreOptions } from "./store-contract";

class MemoryStorage implements KeyValueStorage {
  readonly values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }
}

describeUserDataStoreContract("LocalUserDataStore", (options) => new LocalUserDataStore(new MemoryStorage(), options));

describe("searchQueryKey", () => {
  it("ignores ingredient order, case and the sort order", () => {
    const first = searchRequest(["Egg", "milk"]);
    const second = searchRequest(["milk", "egg"], { filters: { ...first.filters, sort: "quickest" } });
    expect(searchQueryKey(first)).toBe(searchQueryKey(second));
  });

  it("ignores the staples list when staples are switched off", () => {
    const off = searchRequest(["egg"], { useStaples: false, staples: ["salt"] });
    expect(searchQueryKey(off)).toBe(searchQueryKey(searchRequest(["egg"], { useStaples: false, staples: [] })));
    expect(searchQueryKey(off)).not.toBe(searchQueryKey(searchRequest(["egg"])));
  });
});

describe("browser storage", () => {
  let storage: MemoryStorage;
  let store: LocalUserDataStore;

  beforeEach(() => {
    storage = new MemoryStorage();
    store = new LocalUserDataStore(storage, testStoreOptions());
  });

  it("treats unreadable stored data as empty", async () => {
    storage.setItem(`${USER_DATA_KEY_PREFIX}user`, "{not json");
    expect(await store.listSearches("user", 10)).toEqual([]);
  });

  it("reports a full or blocked storage", async () => {
    storage.setItem = () => {
      throw new Error("QuotaExceededError");
    };
    await expect(store.saveSearch("user", searchRequest(["egg"]))).rejects.toMatchObject({
      code: "storage_unavailable",
    });
  });
});
