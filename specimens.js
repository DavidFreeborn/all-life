"use strict";
// Each row introduces species from its own part of the tree. A branch with
// its own row supplies its portraits there. Shorter displays take a prefix.
const specimens = {
  bacteria:
    "escherichia-coli prochlorococcus-marinus caulobacter-crescentus streptomyces-griseus aliivibrio-fischeri bifidobacterium-longum thermus-aquaticus nostoc-commune deinococcus-radiodurans lactobacillus-acidophilus",
  archaea:
    "pyrococcus-furiosus haloquadratum-walsbyi promethearchaeum-syntrophicum halobacterium-salinarum methanothermobacter-thermautotrophicus sulfolobus-acidocaldarius methanobrevibacter-smithii haloferax-volcanii",
  eukaryotes:
    "amoeba-proteus euglena-gracilis macrocystis-pyrifera stentor-coeruleus globigerina-bulloides physarum-polycephalum noctiluca-scintillans vorticella-convallaria thalassiosira-pseudonana fucus-vesiculosus",
  plastids:
    "volvox-carteri ginkgo-biloba cyathea-dealbata taxus-baccata chondrus-crispus polytrichum-commune sequoia-sempervirens cycas-revoluta equisetum-arvense welwitschia-mirabilis ulva-lactuca lepidodendron-aculeatum",
  flowers:
    "nymphaea-alba ophrys-apifera zea-mays magnolia-grandiflora persea-americana iris-pseudacorus cocos-nucifera allium-cepa oryza-sativa piper-nigrum amborella-trichopoda musa-acuminata",
  eudicots:
    "helianthus-annuus quercus-robur dionaea-muscipula rosa-canina papaver-rhoeas theobroma-cacao carnegiea-gigantea trifolium-pratense malus-domestica solanum-lycopersicum salvia-rosmarinus gossypium-hirsutum",
  fungi:
    "amanita-muscaria morchella-esculenta xanthoria-parietina trametes-versicolor saccharomyces-cerevisiae mycena-interrupta hericium-erinaceus cordyceps-militaris aleuria-aurantia boletus-edulis rhizopus-stolonifer lycoperdon-perlatum",
  holo: "aurelia-aurita aplysina-fistularis actinia-equina mnemiopsis-leidyi acropora-palmata salpingoeca-rosetta chrysaora-fuscescens gorgonia-ventalina euplectella-aspergillum hydra-vulgaris",
  bilateria:
    "asterias-rubens octopus-vulgaris cornu-aspersum spirobranchus-giganteus glaucus-atlanticus tridacna-gigas nautilus-pompilius lumbricus-terrestris paracentrotus-lividus dactylioceras-commune hirudo-medicinalis mytilus-edulis",
  moult:
    "maratus-volans grapsus-grapsus hypsibius-exemplaris elrathia-kingii pandinus-imperator daphnia-magna limulus-polyphemus glomeris-marginata oniscus-asellus anomalocaris-canadensis lepas-anatifera scolopendra-gigantea",
  insects:
    "danaus-plexippus apis-mellifera mantis-religiosa lucanus-cervus anax-imperator graphosoma-italicum actias-luna musca-domestica formica-rufa meganeura-monyi morpho-menelaus coccinella-septempunctata",
  chordates:
    "amphiprion-ocellaris carcharodon-carcharias latimeria-chalumnae petromyzon-marinus mola-mola tiktaalik-roseae ciona-intestinalis mobula-birostris danio-rerio neoceratodus-forsteri pterois-volitans otodus-megalodon",
  amphibians:
    "agalychnis-callidryas ambystoma-mexicanum bufo-bufo typhlonectes-natans salamandra-salamandra rana-temporaria dendrobates-tinctorius xenopus-laevis triturus-cristatus",
  reptiles:
    "chelonia-mydas morelia-viridis crocodylus-niloticus chamaeleo-calyptratus sphenodon-punctatus mosasaurus-hoffmannii gekko-gecko gavialis-gangeticus vipera-berus varanus-komodoensis ichthyosaurus-communis iguana-iguana",
  ornithodira:
    "tyrannosaurus-rex stegosaurus-stenops pteranodon-longiceps triceratops-horridus brachiosaurus-altithorax archaeopteryx-lithographica microraptor-gui spinosaurus-aegyptiacus ankylosaurus-magniventris pterodactylus-antiquus parasaurolophus-walkeri velociraptor-mongoliensis",
  birds:
    "alcedo-atthis aptenodytes-forsteri tyto-alba pavo-cristatus struthio-camelus ramphastos-toco fratercula-arctica erithacus-rubecula calypte-anna cygnus-olor raphus-cucullatus ara-macao",
  synapsids:
    "homo-sapiens elephas-maximus panthera-tigris orcinus-orca phascolarctos-cinereus dimetrodon-grandis ornithorhynchus-anatinus desmodus-rotundus sciurus-vulgaris mammuthus-primigenius bradypus-variegatus equus-quagga",
};

// Within a branch the order can change to show its own range of forms.
const moreSpecimens = {
  mammals:
    "ornithorhynchus-anatinus phascolarctos-cinereus loxodonta-africana homo-sapiens panthera-tigris megaptera-novaeangliae pteropus-vampyrus myrmecophaga-tridactyla equus-quagga sciurus-vulgaris",
  primates:
    "homo-sapiens lemur-catta mandrillus-sphinx pongo-abelii saguinus-imperator pan-troglodytes carlito-syrichta gorilla-gorilla hylobates-lar homo-neanderthalensis",
  carnivora:
    "panthera-tigris vulpes-vulpes ursus-maritimus odobenus-rosmarus suricata-suricatta enhydra-lutris canis-lupus acinonyx-jubatus ailuropoda-melanoleuca smilodon-fatalis",
  whales:
    "megaptera-novaeangliae orcinus-orca physeter-macrocephalus tursiops-truncatus balaenoptera-musculus",
  dinosaurs:
    "triceratops-horridus tyrannosaurus-rex alcedo-atthis diplodocus-carnegii stegosaurus-stenops archaeopteryx-lithographica struthio-camelus velociraptor-mongoliensis",
  frogs:
    "agalychnis-callidryas bufo-bufo rana-temporaria xenopus-laevis dendrobates-tinctorius craugastor-xucanebi",
  rayfins:
    "mola-mola danio-rerio pterois-volitans lepisosteus-oculatus amphiprion-ocellaris anguilla-anguilla hippocampus-hippocampus salmo-salar",
  lepidoptera:
    "morpho-menelaus actias-luna aglais-io acherontia-atropos papilio-machaon danaus-plexippus chrysiridia-rhipheus pieris-brassicae",
  molluscs:
    "glaucus-atlanticus nautilus-pompilius pecten-maximus octopus-vulgaris cornu-aspersum tridacna-gigas sepia-officinalis dactylioceras-commune",
  mushrooms:
    "amanita-muscaria mycena-interrupta trametes-versicolor boletus-edulis laetiporus-sulphureus hericium-erinaceus lycoperdon-perlatum cantharellus-cibarius",
  gymno:
    "ginkgo-biloba pinus-pinea cycas-revoluta taxus-baccata sequoia-sempervirens welwitschia-mirabilis picea-abies larix-decidua",
  monocots:
    "ophrys-apifera zea-mays cocos-nucifera iris-pseudacorus oryza-sativa allium-cepa musa-acuminata phyllostachys-edulis",
  rosids:
    "rosa-canina theobroma-cacao quercus-robur trifolium-pratense malus-domestica gossypium-hirsutum pisum-sativum acer-palmatum",
  asterids:
    "helianthus-annuus solanum-lycopersicum salvia-rosmarinus coffea-arabica bellis-perennis capsicum-annuum lavandula-angustifolia solanum-tuberosum",
};
