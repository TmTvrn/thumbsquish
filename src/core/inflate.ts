/** Unpacks what the tools packed with deflate. */
export const inflate = async (packed: Uint8Array): Promise<Uint8Array> =>
  new Uint8Array(
    await new Response(
      new Blob([packed as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw')),
    ).arrayBuffer(),
  );
