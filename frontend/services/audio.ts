function access<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
) {
  return new Promise<T>((resolve, reject) => {
    const request = indexedDB.open("stenory-audio", 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore("recordings");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      try {
        const tx = db.transaction("recordings", mode);
        const result = action(tx.objectStore("recordings"));
        tx.oncomplete = () => resolve(result.result);
        tx.onabort = () => reject(tx.error);
      } catch (error) {
        reject(error);
      } finally {
        db.close();
      }
    };
  });
}
export const saveAudio = (id: string, data: Blob) =>
  access("readwrite", (s) => s.put(data, id));
export const deleteAudio = (id: string) =>
  access("readwrite", (s) => s.delete(id));
export const readAudio = (id: string): Promise<Blob | undefined> =>
  access("readonly", (s) => s.get(id));
