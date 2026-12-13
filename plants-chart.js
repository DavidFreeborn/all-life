"use strict";
// Placements use the 1560 × 840 landscape canvas. The central stem
// follows the lineage of flowering plants. Each fork represents a
// named branch in the atlas, including the shared branch of the two
// microscopic algae at lower left.
const plantsChart = [
  ["green", 780, 780, 48, "Green\nplants"],
  ["chlorophytes", 430, 780, 47, "Chlorophytes"],
  ["chlorophytes~Chlorophyceae~Chlamydomonadales", 430, 655, 7],
  ["volvox-carteri", 555, 655, 28, "Volvox", "t"],
  ["chlamydomonas-reinhardtii", 305, 655, 28, "Swimming\nalga", "t"],
  ["ulva-lactuca", 208, 780, 28, "Sea lettuce", "l"],

  ["strepto", 780, 711, 7],
  ["chara-vulgaris", 916, 711, 28, "Stonewort", "b"],
  ["land", 780, 634, 45, "Land\nplants"],
  ["bryophytes", 1147, 634, 45, "Bryophytes"],
  ["marchantia-polymorpha", 1022, 759, 28, "Liverwort", "b"],
  ["anthoceros-agrestis", 1272, 759, 28, "Hornwort", "b"],
  ["moss", 1344, 634, 38, "Mosses"],
  ["polytrichum-commune", 1470, 508, 28, "Haircap\nmoss", "t"],
  ["sphagnum-palustre", 1470, 760, 28, "Bog moss", "b"],

  ["vascular", 780, 529, 45, "Vascular\nplants"],
  ["lycophytes", 235, 529, 43, "Clubmosses\n& kin"],
  ["lycopodium-clavatum", 84, 529, 28, "Clubmoss", "t"],
  ["lepidodendron-aculeatum", 107, 657, 28, "Scale tree", "r"],
  ["rhynia-gwynne-vaughanii", 668, 641, 28, "Rhynia", "b"],

  ["euphy", 780, 461, 7],
  ["ferns", 1010, 461, 40, "Ferns"],
  ["equisetum-arvense", 918, 553, 28, "Horsetail", "b"],
  ["trueferns", 1222, 461, 7],
  ["cyathea-dealbata", 1320, 363, 28, "Silver fern", "r"],
  ["azolla-filiculoides", 1320, 559, 28, "Water fern", "l"],

  ["seed", 780, 383, 45, "Seed\nplants"],
  ["gymno", 451, 383, 45, "Gymno-\nsperms"],
  ["cycad", 451, 466, 7],
  ["ginkgo-biloba", 343, 466, 28, "Ginkgo", "t"],
  ["cycas-revoluta", 559, 466, 28, "Cycad", "t"],
  ["conifers", 226, 383, 45, "Conifers\n& kin"],
  ["taxus-baccata", 115, 383, 28, "Yew", "b"],
  ["sequoia-sempervirens", 226, 278, 28, "Redwood", "r"],
  ["gnepines", 129, 286, 7],
  ["welwitschia-mirabilis", 53, 210, 28, "Welwitschia", "t"],
  ["pinus-sylvestris", 53, 286, 28, "Scots pine", "b"],

  ["flowers", 780, 274, 48, "Flowering\nplants"],
  ["amborella-trichopoda", 626, 274, 28, "Amborella", "b"],
  ["restflowers", 780, 208, 7],
  ["nymphaea-alba", 932, 310, 28, "Water lily", "r"],
  ["mesangio", 780, 137, 7],

  ["magnoliids", 780, 56, 39, "Magnoliids"],
  ["magnolia-grandiflora", 663, 56, 28, "Magnolia", "l"],
  ["piper-nigrum", 891, 56, 28, "Black pepper", "r"],

  ["monocots", 444, 137, 43, "Monocots"],
  ["asparagales", 444, 239, 38, "Orchids\n& kin"],
  ["ophrys-apifera", 554, 239, 28, "Bee orchid", "t"],
  ["iris-pseudacorus", 355, 328, 28, "Yellow iris", "l"],
  ["commelinids", 324, 137, 7],
  ["musa-acuminata", 324, 55, 28, "Banana", "r"],
  ["cocos-nucifera", 324, 219, 28, "Coconut", "l"],
  ["grasses", 161, 137, 39, "Grasses"],
  ["zea-mays", 75, 51, 28, "Maize", "r"],
  ["oryza-sativa", 243, 55, 28, "Rice", "l"],

  ["eudicots", 1034, 137, 44, "Eudicots"],
  ["papaver-rhoeas", 1034, 237, 28, "Poppy", "l"],
  ["core", 1153, 137, 7],
  ["caryophyllales", 1153, 70, 7],
  ["dionaea-muscipula", 1083, 70, 28, "Venus flytrap", "t"],
  ["carnegiea-gigantea", 1223, 70, 28, "Saguaro", "t"],

  ["rosids", 1304, 137, 40, "Rosids"],
  ["quercus-robur", 1304, 241, 28, "Oak", "b"],
  ["theobroma-cacao", 1468, 137, 28, "Cacao", "b"],
  ["rosa-canina", 1402, 235, 28, "Wild rose", "b"],
  ["pisum-sativum", 1400, 41, 28, "Pea", "r"],

  ["asterids", 1153, 258, 40, "Asterids"],
  ["helianthus-annuus", 1056, 355, 28, "Sunflower", "b"],
  ["solanum-lycopersicum", 1250, 355, 28, "Tomato", "t"],
  ["lavandula-angustifolia", 1153, 358, 28, "Lavender", "b"],
];
