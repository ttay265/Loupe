<script setup lang="ts">
import { computed, ref } from "vue";
import { check } from "../state/check";

const c = computed(() => check.value!);
const broken = ref("");
const icon = computed(() => {
  const src = c.value.item.info.icon;
  return src && src !== "%NOT_FOUND%" && src !== broken.value ? src : "";
});
const facts = computed(() => {
  const { item, name, base } = c.value;
  const out: string[] = [];
  if (base !== name) out.push(base);
  if (item.itemLevel) out.push(`ilvl ${item.itemLevel}`);
  if (item.quality) out.push(`Q${item.quality}%`);
  if (item.gemLevel) out.push(`level ${item.gemLevel}`);
  return out;
});
const states = computed(() => {
  const { item } = c.value;
  return [
    item.isCorrupted && "Corrupted",
    item.isMirrored && "Mirrored",
    item.isSanctified && "Sanctified",
    item.isFractured && "Fractured",
    item.isUnidentified && "Unidentified",
  ].filter(Boolean) as string[];
});
</script>
<template>
  <header class="plate" lang="en">
    <div v-if="icon" class="pic"><img :key="icon" :src="icon" alt="" @error="broken = icon" /></div>
    <div class="who">
      <h1 :title="c.name">{{ c.name }}</h1>
      <p v-if="facts.length || states.length">
        <span v-for="f in facts" :key="f">{{ f }}</span>
        <span v-for="s in states" :key="s" :class="s.toLowerCase()">{{ s }}</span>
      </p>
    </div>
  </header>
</template>
<style scoped>
.plate {
  position: relative;
  display: flex;
  gap: 0.875rem;
  align-items: center;
  padding: 0.25rem 1.25rem 0.875rem;
}
/* nét kẻ dưới tên, mang màu độ hiếm, có mắt kim cương ở giữa */
.plate::before,
.plate::after {
  content: "";
  position: absolute;
  bottom: 0;
}
.plate::before {
  inset-inline: 1.25rem;
  height: 1px;
  background: linear-gradient(
    90deg,
    transparent,
    var(--tone) 35%,
    transparent 48%,
    transparent 52%,
    var(--tone) 65%,
    transparent
  );
  opacity: 0.65;
}
.plate::after {
  left: 50%;
  width: 0.4375rem;
  height: 0.4375rem;
  translate: -50% 50%;
  rotate: 45deg;
  background: var(--tone);
  box-shadow: 0 0 0.5rem color-mix(in srgb, var(--tone) 60%, transparent);
}
.pic {
  width: 3.5rem;
  height: 3.5rem;
  flex: none;
  display: grid;
  place-items: center;
  background: radial-gradient(closest-side, color-mix(in srgb, var(--tone) 34%, transparent), transparent);
}
.pic img {
  max-width: 100%;
  max-height: 100%;
  min-height: 0;
  filter: drop-shadow(0 3px 6px rgb(0 0 0 / 0.5));
}
.who {
  min-width: 0;
}
h1 {
  margin: 0;
  font: 600 calc(1.8125 * var(--fs)) / 1.1 var(--f-game);
  color: var(--tone);
  text-wrap: balance;
  word-spacing: 0.08em;
  overflow-wrap: anywhere;
}
p {
  margin: 0.1875rem 0 0;
  display: flex;
  flex-wrap: wrap;
  column-gap: 0.875rem;
  color: var(--soft);
}
.corrupted {
  color: var(--rust);
}
.fractured {
  color: var(--fractured);
}
.mirrored,
.sanctified {
  color: var(--magic);
}
</style>
