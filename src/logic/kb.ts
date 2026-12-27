export type KbRow = [rumor: string, map: string, mods: string, rating: string];

export interface KbPage {
  title: string;
  columns: KbRow;
  sections: Array<{ title?: string; rows: KbRow[] }>;
}

const expedition: KbPage = {
  title: "Grand Expedition maps",
  columns: ["Rumor", "Map Type", "Mods", "Rating"],
  sections: [
    {
      rows: [
        ["Fallen Stars", "Moor", "Runestones", "S+"],
        ["Cold as ice", "Frigid Bluffs", "Old Expedition", "A+"],
        ["Nothing to drink", "Stagnant Basin", "Oil", "A"],
        ["Endless Cliffs", "Craggy Peninsula", "Rarity/Rogue Exiles", "A"],
        ["Sulphite!", "Scorched Cay", "Increased Rarity", "A"],
        ["Unknown Ruins", "Exhumed Ruins", "Precursor Leylines", "B"],
        ["Something Fishy", "Bleached Shoals", "Gold", "B"],
        ["It's Warm", "Lush Island", "Exp/Beyond/Hoards", "B"],
        ["Bleak and Awful", "Barren Atoll", "Strongbox", "B"],
        ["It's Dry At Least", "Sloughed Gully", "Monster effectiveness", "D"],
        ["Wild, Roaming Free", "Grazed Prairie", "Azmeri Spirits", "D"],
      ],
    },
    {
      title: "Unique Maps",
      rows: [
        ["Reflective Waters", "Lake of Kalandra", "Ring Bases", "A"],
        ["All that Glitters", "Castaway", "Gold", "A"],
        ["Almost paradise", "Untainted paradise", "Exp", "C"],
        ["A good fellow", "Moment of Zen", "Seer", "C"],
      ],
    },
    {
      title: "Bosses",
      rows: [
        ["Origin of the Fall", "Obscure Island", "Olroth", "A"],
        ["Stardrinker", "Secluded Temple", "Uhtred", "A"],
        ["Last To Fall", "Mournful Cliffside", "Vorana", "B"],
        ["End of the Circle", "Sprawling Jungle", "Medved", "B"],
      ],
    },
    {
      title: "Sagas",
      rows: [
        ["Aldurs", "", "Buffs expeditions", "S+ (is a gamble)"],
        ["Olroth", "Obscure Island", "Boss Node", "A"],
        ["Uhtred", "Secluded Temple", "Boss Node", "B+"],
        ["Medhed", "Strange Jungle", "Boss Node", "B+"],
        ["Vorana", "Mournful Cliffside", "Boss Node", "B+"],
      ],
    },
  ],
};

export const KB: KbPage[] = [expedition];
