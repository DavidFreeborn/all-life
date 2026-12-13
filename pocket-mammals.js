"use strict";
// The narrow Mammalia chart keeps the split between hippos and whales
// visible alongside the elephant, primate and marsupial branches.
const pocketMammals = [
  ["mammals", 260, 842, 48, "Mammals"],
  ["monotremes", 113, 792, 43, "Egg-laying\nmammals"],
  ["ornithorhynchus-anatinus", 41, 864, 26, "Platypus", "r"],
  ["tachyglossus-aculeatus", 41, 720, 26, "Echidna", "t"],

  ["theria", 260, 705, 8],
  ["marsupials", 365, 705, 44, "Marsupials"],
  ["didelphis-virginiana", 365, 799, 26, "Opossum", "b"],
  ["diprotodontia", 459, 705, 7],
  ["phascolarctos-cinereus", 459, 620, 26, "Koala", "t"],
  ["macropus-giganteus", 459, 799, 26, "Kangaroo", "b"],

  ["placentals", 260, 600, 49, "Placental\nmammals"],
  ["elephants", 112, 600, 44, "Elephants"],
  ["mammuthus-primigenius", 47, 535, 26, "Woolly\nmammoth", "t"],
  ["loxodonta-africana", 181, 531, 26, "African\nelephant", "t"],
  ["bradypus-variegatus", 378, 600, 26, "Sloth", "b"],

  ["boreo", 260, 447, 8],
  ["euarch", 114, 341, 8],
  ["primates", 114, 211, 45, "Primates"],
  ["lemur-catta", 42, 283, 26, "Lemur", "b"],
  ["hominini", 114, 137, 8],
  ["homo-sapiens", 45, 68, 26, "Human", "t"],
  ["pan-troglodytes", 183, 68, 26, "Chimpanzee", "t"],
  ["rodents", 219, 341, 42, "Rodents"],
  ["sciurus-vulgaris", 290, 270, 26, "Squirrel", "t"],
  ["hydrochoerus-hydrochaeris", 219, 228, 26, "Capybara", "t"],

  ["laur", 365, 341, 8],
  ["desmodus-rotundus", 365, 448, 26, "Vampire\nbat", "b"],
  ["carnivora", 365, 141, 46, "Carnivorans"],
  ["panthera-tigris", 292, 68, 26, "Tiger", "t"],
  ["canis-lupus", 438, 68, 26, "Wolf", "t"],
  ["whalehippo", 449, 425, 41, "Hippos\n& whales"],
  ["hippopotamus-amphibius", 449, 280, 26, "Hippo", "t"],
  ["orcinus-orca", 449, 529, 26, "Orca", "l"],
];
