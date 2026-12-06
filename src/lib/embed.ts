// Embeddings with all-MiniLM-L6-v2 via @huggingface/transformers.
// Falls back to null (caller uses lexical similarity) whenever the model
// cannot be loaded — the app never depends on it.

let pipe: any = null;
let loading: Promise<any> | null = null;

export async function getEmbeddingFn(): Promise<
  ((text: string) => Promise<number[] | null>) | null
> {
  try {
    if (!pipe) {
      if (!loading) {
        loading = (async () => {
          const mod = await import("@huggingface/transformers");
          const { pipeline } = mod as any;
          pipe = await pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2", {
            dtype: "q8",
          });
          return pipe;
        })();
      }
      await loading;
    }
    return async (text: string): Promise<number[] | null> => {
      try {
        const out = await pipe(text, { pooling: "mean", normalize: true });
        return Array.from(out.data as Float32Array);
      } catch {
        return null;
      }
    };
  } catch {
    return null;
  }
}

export async function embedText(text: string): Promise<number[] | null> {
  const fn = await getEmbeddingFn();
  return fn ? fn(text) : null;
}
