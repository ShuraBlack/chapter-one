<script lang="ts">
  import { coverUrl, type Book } from "./player.svelte";
  let { book, label = true }: { book: Book; label?: boolean } = $props();
  // Stable hue per book so placeholders differ from each other.
  const hue = $derived([...book.title].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7));
</script>

{#if coverUrl(book)}
  <img class="cover" src={coverUrl(book)} alt={book.title} draggable="false" />
{:else}
  <div class="cover placeholder" style="--h:{hue}">
    {#if label}<span>{book.title}</span>{/if}
  </div>
{/if}

<style>
  .cover { width: 100%; height: 100%; object-fit: cover; display: block; }
  .placeholder {
    display: grid; place-items: center; padding: 12%; text-align: center;
    background: linear-gradient(145deg, hsl(var(--h) 45% 32%), hsl(calc(var(--h) + 40) 50% 14%));
    font-weight: 600; font-size: clamp(11px, 1.1vw, 16px); line-height: 1.25; color: #ffffffd0;
  }
</style>
