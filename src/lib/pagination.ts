export async function* pages<T>(fetchPage: (offset: number, size: number) => Promise<T[]>, size = 1000): AsyncGenerator<T[]> {
  for (let offset = 0; ; offset += size) {
    const page = await fetchPage(offset, size);
    if (page.length) yield page;
    if (page.length < size) break;
  }
}
