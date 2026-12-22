<script setup lang="ts">
import { computed, ref } from "vue";
import { check } from "../state/check";
import { ItemRarity } from "@/parser";

const c = computed(() => check.value!);
const broken = ref("");
const icon = computed(() => {
  const src = c.value.item.info.icon;
  return src && src !== "%NOT_FOUND%" && src !== broken.value ? src : "";
});
const tone = computed(
  () =>
    ({
      [ItemRarity.Magic]: "var(--magic)",
      [ItemRarity.Rare]: "var(--rare)",
      [ItemRarity.Unique]: "var(--unique)",
      [ItemRarity.Normal]: "var(--normal)",
    })[c.value.item.rarity ?? ItemRarity.Normal],
);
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
  <header class="plate" :style="{ '--tone': tone }">
    <div v-if="icon" class="pic"><img :key="icon" :src="icon" alt="" @error="broken = icon" /></div>
    <div class="who">
      <h1 :title="c.name">{{ c.name }}</h1>
      <p>
        <span v-for="f in facts" :key="f">{{ f }}</span>
        <span v-for="s in states" :key="s" class="state" :class="s.toLowerCase()">{{ s }}</span>
      </p>
    </div>
  </header>
</template>
<style scoped>
.plate {
  display: flex;
  gap: 0.75rem;
  align-items: center;
  padding: 0.5rem 1rem 0.25rem;
}
.pic {
  width: 2.75rem;
  height: 2.75rem;
  flex: none;
  display: grid;
  place-items: center;
}
.pic img {
  max-width: 100%;
  max-height: 100%;
}
.who {
  min-width: 0;
}
h1 {
  margin: 0;
  font: 600 1.4375rem/1.1 "Grenze", serif;
  color: var(--tone);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
p {
  margin: 0.125rem 0 0;
  display: flex;
  flex-wrap: wrap;
  column-gap: 0.75rem;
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
