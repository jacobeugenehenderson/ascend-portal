/* ============================================================================
   NORDSON 3D MODEL SOURCING — a contact sheet and shopping list.
   ----------------------------------------------------------------------------
   One record per product. Fields:
     i   image file in img/ (no extension), or absent
     t   title            by  artist or publisher      st  store
     id  the store's own product ID                     u   listing URL
     p   price in USD (0 = free; null = see pt)          w   list price, if on sale
     pt  price as text, for euro prices and subscriptions (left out of totals)
     l   c commercial · o open (CC0 / GPL, free) · e editorial only · b built in-house
     ln  license, as the store names it
     f   formats          n   note          r   an earlier pick (not used)
     uv  not read on the listing page (from search results only)
   Researched 2 December 2026.
   ========================================================================= */

(function () {
  'use strict';

  var TS = 'TurboSquid', CG = 'CGTrader', SH = 'Superhive', FAB = 'Fab', RH = 'RenderHub', PH = 'Poly Haven';
  var TSL = 'Standard License', CGL = 'Royalty Free License', SHR = 'Royalty Free', FABL = 'Fab Standard License';

  var INDUSTRIES = [
    {
      key: 'appliance', name: 'Appliance',
      lede: 'One artist’s matched “Generic” line is the only commercially licensed, unbranded set of all four appliances built to one standard.',
      hero: [
        { i: 'appl-washdry', t: 'Dryer and Washing Machine Generic White', by: '3D Molier International', st: TS, id: '1289103', u: 'https://www.turbosquid.com/3d-models/1289103', p: 59, l: 'c', ln: TSL, f: '3ds Max 2012 + V-Ray; FBX, OBJ, glTF, USD', n: 'The laundry pair. 177k polygons, PBR.', r: 1 },
        { i: 'appl-fridge', t: 'Refrigerator Side By Side Generic', by: '3D Molier International', st: TS, id: '1348129', u: 'https://www.turbosquid.com/3d-models/1348129', p: 59, l: 'c', ln: TSL, f: '3ds Max + V-Ray; Blender, FBX, glTF', n: '279k polygons. Includes a Blender file: buy first to check the build.', r: 1 },
        { i: 'appl-range', t: 'Dual Fuel Range Generic', by: '3D Molier International', st: TS, id: '1290439', u: 'https://www.turbosquid.com/3d-models/1290439', p: 49, l: 'c', ln: TSL, f: '3ds Max + V-Ray; FBX, OBJ, USD', n: '219k polygons.', r: 1 },
        { i: 'appl-dryer', t: 'Front Load Dryer Generic', by: '3D Molier International', st: TS, id: '1287006', u: 'https://www.turbosquid.com/3d-models/1287006', p: 49, l: 'c', ln: TSL, f: '3ds Max + V-Ray; FBX, OBJ', n: 'Completes the set.', r: 1 },
        { i: 'appl-3duko', t: 'Washing Machine Generic No Name Brand', by: '3duko', st: CG, id: '4935601', u: 'https://www.cgtrader.com/3d-models/interior/other/washing-machine-generic-no-name-brand', p: 17.5, w: 35, l: 'c', ln: CGL + ' (no AI)', f: 'Blender 4.4 Cycles; OBJ, FBX, glTF', n: '74k polygons. Buy here: the TurboSquid copy is editorial only.' },
        { i: 'appl-pack', t: 'Kitchen Appliances Pack', by: 'emodels3D', st: CG, id: '4565464', u: 'https://www.cgtrader.com/3d-models/furniture/appliance/kitchen-appliances-pack', p: 38.5, w: 55, l: 'c', ln: CGL + ' (no AI)', f: 'Blender 3.5 Cycles; OBJ, FBX', n: 'Fridge, hob, dishwasher, microwave; lighter detail.' }
      ],
      setting: [
        { i: 's-kitchen', t: 'Scandinavian Kitchen Interior', by: 'Lucif 3D', st: TS, id: '2164676', u: 'https://www.turbosquid.com/3d-models/scandinavian-kitchen-interior-3d-model-2164676', p: 20, l: 'c', ln: TSL, f: 'Blender 4.0 Cycles; FBX, OBJ', n: 'A complete render-ready kitchen. Its own appliances carry real product names: replace or hide them.', r: 1 },
        { i: 's-washday', t: 'Washday: Procedural Laundry Room Collection', by: 'ZEG', st: SH, id: '268310', u: 'https://superhivemarket.com/products/washday-laundry-room-generator-for-blender', p: 14, l: 'c', ln: 'GPL; buy the Commercial tier', f: 'Blender 4.2–5.2', n: '66 procedural laundry designs. Use it for the room and baskets, not its own machines.', r: 1 },
        { i: 's-kitchen2', t: 'Contemporary Open Kitchen Dining Set', by: 'Ruth3dDesigner', st: TS, id: '2612639', u: 'https://www.turbosquid.com/3d-models/3d-contemporary-open-kitchen-dining-set-neutral-palette-scandinavian-style-2612639', p: 45, l: 'c', ln: TSL, f: 'Blender 3.4 Cycles; USD, glTF, FBX', n: 'Open kitchen and dining, PBR.' },
        { i: 's-livkitchen', t: 'Contemporary Open-Plan Living Room with Kitchen', by: 'interior3dmodels', st: SH, id: '191324', u: 'https://superhivemarket.com/products/living-room-kitchen', p: 15, l: 'c', ln: SHR, f: 'Blender 2.79–3.5', n: 'Full scene plus asset-browser models.' }
      ],
      props: [
        { i: 'p-baskets', t: 'Woven Laundry Basket Collection', by: 'NorthFrame', st: TS, id: '2602602', u: 'https://www.turbosquid.com/3d-models/woven-laundry-basket-collection-3d-2602602', p: 18, l: 'c', ln: TSL, f: 'Blender 5.1; FBX, OBJ', n: 'Baskets, hampers and bins with towels and clothes.', r: 1 },
        { i: 'p-kitchenware', t: 'Kitchenware Accessories Set', by: 'Ruth3dDesigner', st: TS, id: '2638391', u: 'https://www.turbosquid.com/3d-models/3d-model-kitchenware-accessories-set-2638391', p: 15, l: 'c', ln: TSL, f: 'Blender 4.4 Cycles', n: '26 items, 4K PBR.', r: 1 },
        { i: 'p-cartonpallet', t: 'Cardboard Box On Pallet PBR 1', by: '3DmKits', st: TS, id: '2192118', u: 'https://www.turbosquid.com/3d-models/cardboard-box-on-pallet-pbr-1-3d-model-2192118', p: 39, l: 'c', ln: TSL, f: '3ds Max + V-Ray; Blender 3.4', n: 'Shipped appliances on a pallet; no real logos.', r: 1 },
        { i: 'p-palletboxes', t: 'Pallet With Boxes 2 4K 8K', by: 'Modelin', st: TS, id: '1722884', u: 'https://www.turbosquid.com/3d-models/3d-pallet-with-boxes-2-4k-8k-1722884', p: 29, l: 'c', ln: TSL, f: '3ds Max; Blender 2.82, FBX, OBJ', n: '4K and 8K textures.' },
        { i: 'p-kitchenacc', t: 'Kitchen Accessories Essential', by: 'Noctis Vulpes', st: TS, id: '2666176', u: 'https://www.turbosquid.com/3d-models/kitchen-accessories-essential-3d-model-2666176', p: 45, l: 'c', ln: TSL, f: 'Blender 5.0 Cycles; FBX, OBJ, glTF', n: 'Sink, coffee set, herbs, chair.' },
        { t: 'Poly Haven household props', by: 'Poly Haven', st: PH, id: 'cardboard_box_01, wicker_basket_01, wicker_basket_02, wooden_cutting_board', u: 'https://polyhaven.com/models', p: 0, l: 'o', ln: 'CC0', f: '.blend, glTF, FBX', n: 'Free fillers.' }
      ]
    },
    {
      key: 'agriculture', name: 'Agriculture',
      lede: 'The green combine from the booth panel, in a scattered wheat field with bales, silos and fencing.',
      hero: [
        { i: 'ag-cordy', t: 'Modern Combine Harvester Green PBR', by: 'Cordy', st: TS, id: '1944224', u: 'https://www.turbosquid.com/3d-models/1944224', p: 139, l: 'c', ln: TSL, f: 'Blender 2.79 Cycles (native), Blender 3.4; FBX, glTF, USD', n: '217k polygons, 4K textures, body as its own part. No logos or trademarks.', r: 1 },
        { i: 'ag-abrams', t: 'Combine Harvester', by: 'Abrams Studios', st: TS, id: '1570409', u: 'https://www.turbosquid.com/3d-models/1570409', p: 99, l: 'c', ln: TSL, f: 'Blender 2.8 Cycles; FBX, OBJ', n: '71k polygons; lighter close-up detail.' },
        { i: 'ag-royal', t: 'Generic Combine Harvester 01', by: 'royalmix', st: TS, id: '2495935', u: 'https://www.turbosquid.com/3d-models/2495935', p: 149, l: 'c', ln: TSL, f: '3ds Max + Arnold; Blender 3.4, FBX, glTF, USD', n: '1.3M polygons; rated for renders up to 2K.' },
        { i: 'ag-tractor', t: 'Generic Tractor 01', by: 'royalmix', st: TS, id: '2483726', u: 'https://www.turbosquid.com/3d-models/2483726', p: 149, l: 'c', ln: TSL, f: '3ds Max + Arnold; Blender 3.4', n: 'A tractor instead of a combine. 437k polygons.' },
        { i: 'ag-tractorv3', t: 'Generic Tractor v3', by: 'dragosburian', st: TS, id: '1939338', u: 'https://www.turbosquid.com/3d-models/1939338', p: 59, l: 'e', ln: 'Editorial Uses Only', f: 'Blender 3.1 Cycles; FBX, OBJ', n: 'Full drivetrain. Worth asking the artist for a commercial license.' }
      ],
      setting: [
        { i: 's-grassblade', t: 'GrassBlade (Pro)', by: 'Bproduction', st: SH, id: '168512', u: 'https://superhivemarket.com/products/grassblade', p: 76.93, w: 109.9, l: 'c', ln: SHR, f: 'Blender 3.4–5.2', n: 'Wheat, corn, oat, rapeseed and hay biomes; also the lawn for Lawn & Garden.', r: 1 },
        { i: 's-ph-farm', t: 'Poly Haven farm HDRIs', by: 'Poly Haven', st: PH, id: 'farm_field, harvest, hay_bales, dry_hay_field, farmland_overcast', u: 'https://polyhaven.com/hdris', p: 0, l: 'o', ln: 'CC0', f: 'EXR/HDR, up to 29K', n: 'Sky and lighting for the field.', r: 1 },
        { i: 's-acreage', t: 'Acreage: Procedural Crop Field Collection', by: 'ZEG', st: SH, id: '268228', u: 'https://superhivemarket.com/products/acreage-crop-field-vineyard-generator-for-blender', p: 9, l: 'c', ln: 'GPL; buy the Commercial tier', f: 'Blender 4.2–5.2', n: '59 presets including wheat with tramlines and stubble with bales. New, unrated.' },
        { i: 's-wheatfield', t: 'Wheat Field', by: '3D Happy', st: SH, id: '175761', u: 'https://superhivemarket.com/products/wheat-field', p: 25, l: 'c', ln: SHR, f: 'Blender 3.1 Cycles; FBX, OBJ', n: 'Dense wheat; its vintage props are off-brief.' }
      ],
      props: [
        { i: 'p-haybale', t: 'Round Hay Bale', by: '3Dmae', st: TS, id: '2114206', u: 'https://www.turbosquid.com/3d-models/3d-round-hay-bale-2114206', p: 23, l: 'c', ln: TSL, f: 'Blender 3.6 Cycles', n: 'Real scale, 8K textures.', r: 1 },
        { i: 'p-silo', t: 'Grain Silo Collection', by: 'architectural3dart', st: TS, id: '2439749', u: 'https://www.turbosquid.com/3d-models/grain-silo-collection-3d-model-2439749', p: 29, l: 'c', ln: TSL, f: 'Blender; FBX, OBJ', n: 'Grain bins and silos.', r: 1 },
        { i: 'p-fence', t: 'Wooden Farm Fence With Texture', by: 'Valery Glovasky', st: TS, id: '1937112', u: 'https://www.turbosquid.com/3d-models/3d-wooden-farm-fence-with-texture-model-1937112', p: 5, l: 'c', ln: TSL, f: 'Blender 3.1; FBX, OBJ', n: '', r: 1 },
        { i: 'p-tipper', t: 'Agricultural Tipper Trailer Clean', by: '3D Molier International', st: TS, id: '1583584', u: 'https://www.turbosquid.com/3d-models/agricultural-tipper-trailer-clean-3d-model-1583584', p: 69, l: 'c', ln: TSL, f: '3ds Max + V-Ray; Blender 2.8', n: 'A generic grain trailer; the alternatives found were branded.' },
        { i: 'p-hayscan', t: 'Hay Bale 3D Scan', by: 'ARTISTHAMMAD', st: TS, id: '2404863', u: 'https://www.turbosquid.com/3d-models/3d-hay-bale-3d-scan-2404863', p: 5, l: 'c', ln: TSL, f: 'Blender 4.2; USD, FBX, glTF', n: 'Strapped square bale.' },
        { i: 'p-farmbldg', t: '7 PBR Farm Buildings Collection', by: 'CGBuildings2024', st: TS, id: '2473347', u: 'https://www.turbosquid.com/3d-models/3d-7-pbr-farm-buildings-collection-2473347', p: 59, l: 'c', ln: TSL, f: 'Blender, FBX, USD, glTF', n: 'Barn, sheds, hangar.' }
      ]
    },
    {
      key: 'construction', name: 'Heavy Construction Equipment',
      lede: 'The yellow articulated hauler from the booth panel, working in a quarry beside a second generic machine.',
      hero: [
        { i: 'con-ripple', t: 'Generic Articulated Dump Truck', by: 'RippleDesign', st: TS, id: '2385576', u: 'https://www.turbosquid.com/3d-models/3d-generic-articulated-dump-truck-2385576', p: 79, l: 'c', ln: TSL, f: '3ds Max + V-Ray; Blender 3.4, glTF, FBX; textures to 8K', n: '512k polygons, built for extreme close-ups. Also in a four-vehicle set ($199).', r: 1 },
        { i: 'con-exc', t: 'Generic Excavator', by: 'RippleDesign', st: TS, id: '2288257', u: 'https://www.turbosquid.com/3d-models/3d-generic-excavator-model-2288257', p: 99, l: 'c', ln: TSL, f: '3ds Max + V-Ray; FBX, OBJ', n: 'Same artist and standard.' },
        { i: 'con-phil', t: 'Articulated Dump Truck (rigged)', by: 'philriveramedia', st: TS, id: '1974714', u: 'https://www.turbosquid.com/3d-models/articulated-dump-truck-3d-model-1974714', p: 160, l: 'c', ln: TSL, f: 'Maya + Arnold; FBX', n: 'Animated dump and steering; based on a Volvo hauler, unbranded.' }
      ],
      setting: [
        { i: 's-quarrykit', t: 'Open Pit Quarry And Aggregate Plant Pro Kit', by: 'Cheap 3DStudio', st: TS, id: '2650337', u: 'https://www.turbosquid.com/3d-models/3d-open-pit-quarry-and-aggregate-plant-pro-kit-model-2650337', p: 249, l: 'c', ln: TSL, f: 'Blender 5.2 Cycles; FBX', n: 'Modular quarry with haul truck, crusher and screens. Generic, no logos.', r: 1 },
        { i: 's-quarryland', t: 'Open Pit Quarry Landscape M1', by: 'ZUREL', st: TS, id: '2551148', u: 'https://www.turbosquid.com/3d-models/open-pit-quarry-landscape-m1-3d-model-2551148', p: 40, l: 'c', ln: TSL, f: 'Blender 4.4 Cycles; FBX, OBJ', n: 'Terraced pit with wheel ruts.' },
        { i: 's-quarryscan', t: 'Photoscanned Industrial Mine Quarry', by: 'WillWez', st: TS, id: '2588847', u: 'https://www.turbosquid.com/3d-models/photoscanned-industrial-mine-quarry-open-mine-model-2588847', p: 50, l: 'c', ln: TSL, f: 'Blender Cycles; FBX', n: 'A scanned quarry.' },
        { i: 's-roadworks', t: 'Construction Site And Roadworks Pro Kit', by: 'Cheap 3DStudio', st: TS, id: '2650356', u: 'https://www.turbosquid.com/3d-models/construction-site-and-roadworks-pro-kit-3d-model-2650356', p: 199, l: 'c', ln: TSL, f: 'Blender 5.2 Cycles; FBX', n: 'Recommended under Pipe; 22 generic machines.' }
      ],
      props: [
        { i: 'p-loader', t: 'Articulated Wheel Loader 18t With Rock Bucket', by: 'Cheap 3DStudio', st: TS, id: '2650704', u: 'https://www.turbosquid.com/3d-models/3d-articulated-wheel-loader-18t-with-rock-bucket-2650704', p: 22, l: 'c', ln: TSL, f: 'Blender 5.2 Cycles; FBX', n: 'The second machine. No logos.', r: 1 },
        { i: 'p-cones', t: 'Traffic Cones Dirty PBR', by: 'byelaman', st: TS, id: '1843842', u: 'https://www.turbosquid.com/3d-models/3d-traffic-cones-dirty-pbr-1843842', p: 9, l: 'c', ln: TSL, f: 'Blender 2.91; FBX, OBJ', n: '', r: 1 },
        { t: 'Poly Haven site props', by: 'Poly Haven', st: PH, id: 'concrete_road_barrier, concrete_road_barrier_02, modular_chainlink_fence, flood_lights, portable_generator', u: 'https://polyhaven.com/models', p: 0, l: 'o', ln: 'CC0', f: '.blend, glTF, FBX', n: 'Barriers, fencing, lights.', r: 1 },
        { i: 'p-conepack', t: 'Ultimate Traffic Cone Mega Pack', by: 'Poly Forge', st: TS, id: '2597451', u: 'https://www.turbosquid.com/3d-models/3d-model-ultimate-traffic-cone-mega-pack-city-props-2597451', p: 199, l: 'c', ln: TSL, f: 'Blender, USD, glTF, FBX', n: 'Nine packs of cones, delineators and barricades.' }
      ]
    },
    {
      key: 'lawn', name: 'Lawn & Garden',
      lede: 'The best-detailed unbranded riding mower, on a scattered lawn with tools and a shed.',
      hero: [
        { i: 'lawn-qlee', t: 'Ride-On Lawn Mower Realistic Garden Tractor PBR', by: 'Q-lee', st: RH, id: 'q-lee/ride-on-lawn-mower-realistic-garden-tractor-pbr-textures', u: 'https://www.renderhub.com/q-lee/ride-on-lawn-mower-realistic-garden-tractor-pbr-textures', p: 69, l: 'c', ln: 'Extended Use License', f: '3ds Max + V-Ray; FBX; 16 PBR maps at 4K', n: '121k polygons in 117 separate parts, real-world scale.', r: 1 },
        { i: 'lawn-hp', t: 'High Poly Riding Lawnmower', by: 'CGTrader seller', st: CG, id: '2534743', u: 'https://www.cgtrader.com/3d-models/industrial/industrial-machine/high-poly-riding-lawnmower', p: 30, l: 'c', ln: CGL, f: 'Blender; OBJ, FBX', n: '368k polygons.' },
        { i: 'lawn-trailer', t: 'Riding Lawn Mower with Trailer and Snow Blade', by: 'CGTrader seller', st: CG, id: '3118301', u: 'https://www.cgtrader.com/3d-models/vehicle/other/riding-lawn-mower-with-trailer-and-snow-blade', p: 55.3, w: 79, l: 'c', ln: CGL + ' (no AI)', f: 'Blender', n: '420k polygons.' },
        { i: 'lawn-orange', t: 'Simplicity Courier Ride-On Mower, Orange', by: 'TurboSquid seller', st: TS, id: '2497274', u: 'https://www.turbosquid.com/3d-models/simplicity-courier-lawn-mower-ride-on-orange-model-2497274', p: 79, l: 'e', ln: 'Editorial Uses Only', f: '3ds Max + V-Ray, C4D', n: 'Matches the booth photo, but a branded replica.' }
      ],
      setting: [
        { i: 's-grassblade', t: 'GrassBlade (Pro)', by: 'Bproduction', st: SH, id: '168512', u: 'https://superhivemarket.com/products/grassblade', p: 76.93, w: 109.9, l: 'c', ln: SHR, f: 'Blender 3.4–5.2', n: 'The lawn. Bought once, listed under Agriculture too.', r: 1 },
        { t: 'Poly Haven garden HDRIs', by: 'Poly Haven', st: PH, id: 'residential_garden, garden_nook, pretoria_gardens', u: 'https://polyhaven.com/hdris', p: 0, l: 'o', ln: 'CC0', f: 'EXR/HDR', n: 'Sky and surroundings.', r: 1 },
        { i: 's-backyard', t: 'Realistic Backyard Landscape', by: 'altruist541', st: TS, id: '2201616', u: 'https://www.turbosquid.com/3d-models/3d-realistic-backyard-landscape-model-model-2201616', p: 23, l: 'c', ln: TSL, f: 'Blender 3.1 Cycles; C4D, 3ds Max', n: 'A ready-made garden.' },
        { i: 's-backyard2', t: 'House Backyard Landscape', by: 'altruist541', st: TS, id: '2046484', u: 'https://www.turbosquid.com/3d-models/house-backyard-landscape-3d-model-3d-2046484', p: 24, l: 'c', ln: TSL, f: '3ds Max + V-Ray; Blender 3 Cycles', n: 'Hedges, grass, garden modules.' },
        { i: 's-botaniq', t: 'Botaniq: Trees (full)', by: 'polygoniq', st: SH, id: '155360', u: 'https://superhivemarket.com/products/botaniq-trees', p: 99.99, l: 'c', ln: SHR, f: 'Blender 4.2–5.3', n: 'Trees and shrubs to frame shots. Lite $39.99.' }
      ],
      props: [
        { i: 'p-gardentools', t: 'Garden Tools Collection Blue Green', by: 'dika3d', st: TS, id: '2580825', u: 'https://www.turbosquid.com/3d-models/garden-tools-collection-blue-green-3d-model-2580825', p: 30, l: 'c', ln: TSL, f: 'Blender 5 Cycles; FBX, OBJ, glTF', n: '4K textures.', r: 1 },
        { i: 'p-blower', t: 'Cordless Leaf Blower', by: 'Authentic 3D Models UK', st: TS, id: '2640056', u: 'https://www.turbosquid.com/3d-models/cordless-leaf-blower-with-detachable-nozzle-intake-grille-and-battery-3d-model-2640056', p: 8, l: 'c', ln: TSL, f: 'Blender 5.2 Cycles; FBX', n: 'Generic design.', r: 1 },
        { i: 'p-shed', t: 'Garden Wood Storage Shed', by: 'Suresh Pandiyan', st: TS, id: '2575315', u: 'https://www.turbosquid.com/3d-models/garden-wood-storage-shed-model-2575315', p: 3, l: 'c', ln: TSL, f: 'Blender 4.3 Cycles; FBX, OBJ, GLB', n: '', r: 1 },
        { i: 'p-trimmer', t: 'Corded Electric String Trimmer', by: '3D Molier International', st: TS, id: '2206390', u: 'https://www.turbosquid.com/3d-models/3d-corded-electric-string-trimmer-2206390', p: 18, l: 'c', ln: TSL, f: '3ds Max + V-Ray', n: 'Other trimmers found were branded.', uv: 1 },
        { t: 'Poly Haven “The Shed” props', by: 'Poly Haven', st: PH, id: 'watering_can_metal_01, garden_sprinkler_01, garden_gloves_01, trowel_01, planter_box_01', u: 'https://polyhaven.com/models', p: 0, l: 'o', ln: 'CC0', f: '.blend, glTF, FBX', n: 'Free fillers.' }
      ]
    },
    {
      key: 'architectural', name: 'Architectural',
      lede: 'Powder-coated aluminium channel and extrusions. The hero profiles are built in-house as CAD from standard catalogue shapes, which also gives technical drawings; these support them.',
      hero: [
        { t: 'Aluminium profiles, built in-house', by: 'Channel, mullion, louvre blade, handrail', st: 'In-house', id: '—', p: 0, l: 'b', ln: 'Built in-house', f: 'STEP, rendered and drawn by the studio stage', n: 'Catalogue CAD is licensed for design use only, so the heroes are drawn from published standard shapes.', r: 1 },
        { i: 'arch-pergola', t: 'Bioclimatic Louvered Pergola 4x3', by: 'Marc3Design', st: TS, id: '2620283', u: 'https://www.turbosquid.com/3d-models/3d-bioclimatic-louvered-pergola-4x3-2620283', p: 9, l: 'c', ln: TSL, f: '3ds Max + Corona; Blender 2.83, glTF, FBX', n: 'Louvre blades and end caps with close-up bevels. 112k polygons.', r: 1 },
        { i: 'arch-doors', t: 'Collection of Aluminium Profiles for Doors', by: 'AIG', st: CG, id: '3100989', u: 'https://www.cgtrader.com/3d-models/architectural/door/collection-of-aluminium-profiles-for-doors', p: 4.9, w: 7, l: 'c', ln: CGL + ' (no AI)', f: 'Blender 2.91 Cycles; OBJ, FBX, glTF', n: '24 profiles, real-world scale.', r: 1 },
        { i: 'arch-stairs', t: 'Collection of Aluminium Profiles for Stairs', by: 'AIG', st: CG, id: '3131825', u: 'https://www.cgtrader.com/3d-models/architectural/other/collection-of-aluminium-profiles-for-stairs', p: 4.9, l: 'c', ln: CGL + ' (no AI)', f: 'Blender 2.91 Cycles; OBJ, FBX', n: '12 profiles at 1 m.', r: 1 },
        { i: 'arch-shade', t: 'Aluminium Sun Shade', by: 'MR.AnyCAD', st: FAB, id: 'fa1b8e9c-afa5-49ea-8fc6-238dac506f73', u: 'https://www.fab.com/listings/fa1b8e9c-afa5-49ea-8fc6-238dac506f73', p: 36.99, l: 'c', ln: FABL + ' (tiers to $71.99)', f: 'FBX, OBJ (SolidWorks origin)', n: 'Fin assembly; the seller may supply CAD.' },
        { i: 'arch-rail', t: 'Aluminum Extruded Balustrade Handrail', by: 'MR.AnyCAD', st: FAB, id: '0263d1db-b961-4420-9757-8d0510ed33b7', u: 'https://www.fab.com/listings/0263d1db-b961-4420-9757-8d0510ed33b7', p: 14.99, l: 'c', ln: FABL + ' (tiers to $27.99)', f: 'FBX, OBJ', n: 'Short sample length.' },
        { i: 'arch-cw', t: 'Curtain Wall Aluminum Corner With All Accessories', by: 'bashar_jalal', st: TS, id: '2449107', u: 'https://www.turbosquid.com/3d-models/3d-curtain-wall-aluminum-corner-with-all-accessories-3d-model-2449107', p: 7, l: 'c', ln: TSL, f: '3ds Max + V-Ray; FBX, OBJ', n: 'Copies a named manufacturer’s profile: reference only.' }
      ],
      setting: [
        { i: 's-facadekit', t: 'Modern City Street Premium Facade And Street Kit', by: 'Cheap 3DStudio', st: TS, id: '2650203', u: 'https://www.turbosquid.com/3d-models/3d-modern-city-street-premium-facade-and-street-kit-2650203', p: 59, l: 'c', ln: TSL, f: 'Blender 5.2 Cycles; FBX', n: '48 modular façade and street pieces, unbranded.', r: 1 },
        { i: 's-louvers', t: 'Facade Louvers Systems (3)', by: 'FairouzMesh', st: TS, id: '2631470', u: 'https://www.turbosquid.com/3d-models/3d-model-facade-louvers-systems-2631470', p: 35, l: 'c', ln: TSL, f: 'Blender, FBX, glTF, USD', n: 'Louvre cladding, horizontal and vertical louvres: re-material in powder coat.', r: 1 },
        { i: 's-archvogue', t: 'Arch Vogue', by: 'KitBash3D', st: 'KitBash3D', id: 'arch-vogue', u: 'https://kitbash3d.com/products/arch-vogue', p: 87, w: 145, l: 'c', ln: 'KitBash3D Individual license', f: 'Not listed on the page', n: 'Modern glass and timber architecture.' },
        { i: 's-office', t: 'Modern Commercial Office Building', by: 'kagunyim', st: TS, id: '2592274', u: 'https://www.turbosquid.com/3d-models/3d-modern-commercial-office-building-2592274', p: 10, l: 'c', ln: TSL, f: 'Blender 5.1; USD, FBX, glTF', n: 'Tower with a ground-floor plaza.' }
      ],
      props: [
        { i: 'p-cantilever', t: 'Cantilever Racking System Collection', by: 'architectural3dart', st: TS, id: '2507750', u: 'https://www.turbosquid.com/3d-models/3d-cantilever-racking-system-collection-model-2507750', p: 35, l: 'c', ln: TSL, f: 'Blender; FBX, OBJ', n: 'Racks for profile bundles.', r: 1 },
        { i: 'p-hollow', t: 'Metallic Rectangular Steel Hollow Profiles', by: 'FAD Tutorials', st: TS, id: '2607718', u: 'https://www.turbosquid.com/3d-models/3d-metallic-rectangular-steel-hollow-profiles-2607718', p: 2, l: 'c', ln: TSL, f: 'Blender 5.0 Cycles; glTF, FBX, OBJ', n: 'Bundles and offcuts, re-materialled as powder-coated aluminium.', r: 1 },
        { i: 'p-tslot', t: 'Aluminum Profile Construction Kit: T-Slot', by: 'TheZerdas', st: TS, id: '2659019', u: 'https://www.turbosquid.com/3d-models/aluminum-profile-construction-kit-tslot-extrusions-and-hardware-3d-model-2659019', p: 14, l: 'c', ln: TSL, f: 'Blender 5.2 Cycles; USD, FBX, STL', n: 'Catalogue-accurate profiles and fixings.' }
      ]
    },
    {
      key: 'ev', name: 'EV Battery & Automotive',
      lede: 'The battery is the product: a hero pack for close-ups, then the same pack inside a glass SUV, on the mavas chassis with its motor and drive unit, on an assembly line with a robot arm.',
      hero: [
        { i: 'ev-molier-batt', t: 'High Voltage Traction Battery', by: '3D Molier International', st: TS, id: '2584710', u: 'https://www.turbosquid.com/3d-models/high-voltage-traction-battery-3d-model-2584710', p: 59, l: 'c', ln: TSL, f: '3ds Max 2020 + V-Ray, Corona, Arnold; Blender, FBX, OBJ; 4K PBR textures', n: 'The hero battery, for close-ups: stacked cell modules, busbars, orange HV cabling, connectors and control units under layered covers. 743k polygons, 174 × 121 × 34 cm. Its shape recalls a production pack but carries no marks. Too tall to sit under the sports car.' },
        { i: 'ev-mavas', t: 'EV Rolling Chassis with Battery Pack, E-Axle and Charging Plugs', by: 'mavas', st: TS, id: '2651682', u: 'https://www.turbosquid.com/3d-models/3d-ev-rolling-chassis-with-battery-pack-eaxle-and-charging-plugs-2651682', p: 25, l: 'c', ln: TSL, f: 'Blender 5.2 Cycles; USD, FBX, OBJ, glTF', n: 'The car’s works: battery skateboard, motor, inverter and gearbox, suspension, steering and brakes, every part separate, real scale in metres, rigged. Its own battery is mid-level (cells shown only as module tops); the 3D Molier pack takes its place. Looks hi-tech once given machined, anodised and copper materials.', r: 1 },
        { i: 'ev-behr-suv', t: 'Generic Modern SUV', by: 'Behr Bros', st: TS, id: '2420263', u: 'https://www.turbosquid.com/3d-models/3d-generic-modern-suv-2420263', p: 159, l: 'c', ln: TSL, f: '3ds Max 2018 + V-Ray; Blender, FBX, OBJ and more', n: 'The glass body: a brandless electric crossover, very high definition, with a full textured interior so seats show through the glass, modelled lights and opening doors. 474k polygons. Tall enough for the battery hump under the rear seat. Check its wheelbase against the mavas chassis after buying; if they differ, keep its own wheels and take only the drive unit from mavas.' },
        { i: 'ev-shc', t: 'Generic Electric Sports Car Pack', by: 'SHcreations', st: SH, id: '159907', u: 'https://superhivemarket.com/products/generic-electric-sports-car-pack', p: 24, l: 'c', ln: SHR, f: 'Blender 2.8 Cycles; FBX, GLB', n: 'Reference: an earlier choice of glass body, replaced by the Behr Bros SUV. Low two- and four-door shapes with a basic battery and motor.', r: 1 },
        { i: 'p-sportscar', t: 'Generic Sports Car', by: 'Alexey_33', st: TS, id: '2508899', u: 'https://www.turbosquid.com/3d-models/3d-generic-sports-car-2508899', p: 139, l: 'c', ln: TSL, f: '3ds Max + V-Ray, Blender 3.6 Cycles; FBX', n: 'Reference: a finished sports coupe, replaced by the Behr Bros SUV. Too low for the battery, and its big grille reads as a petrol car.' },
        { i: 'ev-qlee', t: 'Generic Electric Car FWD Chassis X-Ray', by: 'QLEE3D', st: CG, id: '6782056', u: 'https://www.cgtrader.com/3d-models/car/suv/generic-electric-car-fwd-chassis-x-ray', p: 239, l: 'c', ln: CGL + ' (no AI)', f: '3ds Max 2013 + V-Ray or mental ray; FBX, OBJ (unsmoothed, no materials)', n: 'Reference: a complete crossover ghosted over its battery platform, replaced by the Behr Bros SUV. An older 3ds Max 2013 build whose materials all need remaking for Blender. Also in the Electric X-ray Chassis Pack for $167.30.' },
        { i: 'ev-qapqor', t: 'Electric Car Chassis X-Ray', by: 'qapqor', st: TS, id: '1991643', u: 'https://www.turbosquid.com/3d-models/electric-car-chassis-xray-3d-model-1991643', p: 259, l: 'c', ln: TSL, f: '3ds Max + V-Ray; FBX', n: '7.9M polygons. Check the body isn’t a real car’s design.' },
        { i: 'ev-yucel', t: 'Generic Electric Car With Internal Parts', by: 'yucelyilmaz', st: TS, id: '1985804', u: 'https://www.turbosquid.com/3d-models/3d-model-generic-electric-car-with-internal-parts-1985804', p: 195, l: 'c', ln: TSL, f: 'Maya + Arnold; OBJ', n: 'Detailed platform, 696 parts, no body.' },
        { i: 'ev-cutaway', t: 'EV Battery Pack Cutaway', by: 'zarrarabbas73', st: RH, id: 'zarrarabbas73/ev-battery-pack-cutaway', u: 'https://www.renderhub.com/zarrarabbas73/ev-battery-pack-cutaway', p: 2.99, l: 'c', ln: 'Extended Use License', f: 'Blender; FBX, GLB', n: 'Pack alone. AI-assisted listing.' }
      ],
      setting: [
        { i: 's-assembly', t: 'Idle Automotive Assembly Line Structure Without Robots', by: '3D Molier International', st: TS, id: '2501261', u: 'https://www.turbosquid.com/3d-models/idle-automotive-assembly-line-structure-without-robots-3d-model-2501261', p: 99, l: 'c', ln: TSL, f: '3ds Max/C4D/Maya; Blender, FBX, glTF, USD', n: 'Conveyors, body line structure, safety enclosures. 6M polygons.', r: 1 },
        { i: 's-showroom', t: 'Car Exposition: Light Grid Showroom Scene', by: 'Icepun', st: TS, id: '2656778', u: 'https://www.turbosquid.com/3d-models/car-exposition-light-grid-showroom-scene-model-2656778', p: 6, l: 'c', ln: TSL, f: 'Blender 5.2 Cycles; USD, glTF, FBX', n: 'Light-grid ceiling and mirror floor. Also the wheels’ stage.', r: 1 },
        { i: 's-battfactory', t: 'Lithium Ion Battery Factory', by: 'anim3d', st: TS, id: '1811565', u: 'https://www.turbosquid.com/3d-models/3d-lithium-ion-battery-factory-model-1811565', p: 28, l: 'c', ln: TSL, f: '3ds Max + V-Ray; FBX, OBJ', n: 'Animated production hall.' }
      ],
      props: [
        { i: 'p-robot', t: 'Industrial Robot Arm 6 Axis Rigged with 8 Tools', by: 'LexiTheCalm', st: TS, id: '2656199', u: 'https://www.turbosquid.com/3d-models/industrial-robot-arm-6-axis-rigged-with-8-tools-3d-2656199', p: 59, l: 'c', ln: TSL, f: 'Blender 4.2 Cycles; glTF, FBX', n: 'Generic arm, IK/FK rig, eight end effectors.', r: 1 },
        { i: 'p-charger', t: 'Dual-Port EV Charging Station Kit', by: 'Brumby Visuals', st: TS, id: '2632079', u: 'https://www.turbosquid.com/3d-models/3d-model-dualport-ev-charging-station-kit-2632079', p: 39, l: 'c', ln: TSL, f: 'Blender 5.0 Cycles; USD, FBX, glTF', n: 'Original generic design.', r: 1 },
        { i: 'p-battrack', t: 'Modular Li-ion Battery Storage Rack System', by: 'luspenzia', st: TS, id: '2560847', u: 'https://www.turbosquid.com/3d-models/modular-liion-battery-storage-rack-system-model-2560847', p: 19, l: 'c', ln: TSL, f: 'Blender 5.1; FBX', n: 'Check its materials in Cycles.', r: 1 },
        { i: 'p-workshop', t: 'Auto Service and Tire Workshop Equipment Bundle', by: 'Adam Coss', st: TS, id: '2660078', u: 'https://www.turbosquid.com/3d-models/auto-service-and-tire-workshop-equipment-bundle-10-models-3d-model-2660078', p: 40, w: 50, l: 'c', ln: TSL, f: 'Blender; glTF', n: 'The two-post lift and jack. Recommended under Wheels.' }
      ]
    },
    {
      key: 'pipe', name: 'Pipe',
      lede: 'Coated line pipe, built in-house as CAD from the published pipe-size standard, laid out on a construction right-of-way with a sideboom crane.',
      hero: [
        { t: 'Coated pipe stack, built in-house', by: 'From ASME B36.10 pipe sizes', st: 'In-house', id: '—', p: 0, l: 'b', ln: 'Built in-house', f: 'STEP, rendered and drawn by the studio stage', n: 'True diameters and walls, bevelled ends, coloured end bands; drawings from the same file.', r: 1 },
        { i: 'pipe-molier', t: 'Steel Pipes Bundle 6 Meters', by: '3D Molier International', st: TS, id: '2211542', u: 'https://www.turbosquid.com/3d-models/steel-pipes-bundle-6-meters-3d-model-2211542', p: 19, l: 'c', ln: TSL, f: '3ds Max + V-Ray; Blender 2.8, C4D', n: 'A banded bundle.' },
        { i: 'pipe-fab', t: 'Industrial Steel Beams/Pipes Stack Pack', by: 'Simo Ziebs', st: FAB, id: '057ff1fe-a64a-4683-a82f-4e776fb92047', u: 'https://www.fab.com/listings/057ff1fe-a64a-4683-a82f-4e776fb92047', p: 16.99, l: 'c', ln: FABL, f: 'FBX, glTF, USDZ', n: '31k triangles; background filler.' },
        { i: 'pipe-beams', t: 'Steel Pipes and Beams Collection', by: 'Cameron Schmaltz', st: FAB, id: '911f5b50-040f-44c2-91ae-28e9640356b5', u: 'https://www.fab.com/listings/911f5b50-040f-44c2-91ae-28e9640356b5', p: 11.99, l: 'c', ln: FABL + ' (tiers to $19.99)', f: 'Blender; FBX, glTF', n: 'Single lengths to arrange.' }
      ],
      setting: [
        { i: 's-roadworks', t: 'Construction Site And Roadworks Pro Kit', by: 'Cheap 3DStudio', st: TS, id: '2650356', u: 'https://www.turbosquid.com/3d-models/construction-site-and-roadworks-pro-kit-3d-model-2650356', p: 199, l: 'c', ln: TSL, f: 'Blender 5.2 Cycles; FBX', n: '79 pieces including 22 generic machines, for the right-of-way.', r: 1 },
        { i: 's-ph-yard', t: 'Poly Haven yard HDRIs', by: 'Poly Haven', st: PH, id: 'construction_yard, factory_yard', u: 'https://polyhaven.com/a/construction_yard', p: 0, l: 'o', ln: 'CC0', f: 'EXR/HDR, 16K', n: 'Sky for the yard and the coating-plant exterior.', r: 1 },
        { i: 's-trench', t: 'Pipeline Terrain Construction-Site Photogrammetry', by: 'looppy7', st: TS, id: '2337015', u: 'https://www.turbosquid.com/3d-models/pipeline-terrain-constructionsite-photogrammetry-3d-2337015', p: 9, l: 'c', ln: TSL, f: 'FBX; 8K texture', n: 'A scanned pipeline trench.' }
      ],
      props: [
        { i: 'p-sideboom', t: 'Pipelayer Crawler Sideboom Construction Crane', by: 'QLEE', st: TS, id: '2655121', u: 'https://www.turbosquid.com/3d-models/pipelayer-crawler-sideboom-construction-crane-pbr-midpoly-model-2655121', p: 99, l: 'c', ln: TSL, f: 'Blender 5 Cycles; USD, FBX, glTF', n: 'The machine that lays line pipe. Unbranded. Worn version: 2656668.', r: 1 },
        { i: 'p-pipestand', t: 'Pipe Support Stand with Open V Cradle', by: 'modelora', st: TS, id: '2636240', u: 'https://www.turbosquid.com/3d-models/pipe-support-stand-with-open-v-cradle-and-retained-height-pin-3d-model-2636240', p: 5, l: 'c', ln: TSL, f: 'Blender 5.2 Cycles; glTF, FBX', n: '', r: 1 },
        { i: 'p-cranehook', t: 'Crane Hook Lifting Steel Pipes', by: 'Mechan3D', st: TS, id: '2293856', u: 'https://www.turbosquid.com/3d-models/3d-model-crane-hook-lifting-steel-pipes-2293856', p: 19, l: 'c', ln: TSL, f: '3ds Max + V-Ray; glTF, USD, FBX', n: 'Hook, slings and a bundle.', r: 1 },
        { i: 'p-dekogon', t: 'Jobsite: Pipe Stacks', by: 'Dekogon Studios', st: FAB, id: '9e909a6e-56df-4a85-b69e-ec90cafd2ba1', u: 'https://www.fab.com/listings/9e909a6e-56df-4a85-b69e-ec90cafd2ba1', p: 5.99, l: 'c', ln: FABL + ' (tiers to $9.99)', f: 'FBX, glTF, USDZ', n: 'Game resolution; background only.' }
      ]
    },
    {
      key: 'wheels', name: 'Aluminum Wheels',
      lede: 'A close-up wheel with rim, tyre, caliper and disc as separate parts, in a tyre workshop or on the showroom stage.',
      hero: [
        { i: 'wheel-wolf', t: 'Sports Car Wheel Assembly #1', by: 'wolf3d', st: SH, id: '174090', u: 'https://superhivemarket.com/products/sports-car-wheel-assembly-1', p: 24.37, l: 'c', ln: SHR, f: 'Blender 2.92 Cycles; FBX, OBJ; 8K textures', n: 'Up to 362k polygons. Styling inspired by HRE, Brembo and Michelin: remove any lettering.', r: 1 },
        { i: 'wheel-red', t: 'Black Multi-Spoke Wheel with Red Brake Caliper', by: 'CGTrader seller', st: CG, id: '7252671', u: 'https://www.cgtrader.com/3d-models/vehicle/vehicle-part/black-multi-spoke-wheel-with-red-brake-caliper', p: 39, l: 'c', ln: CGL, f: 'Blender, 3ds Max', n: 'Exactly the booth photo.' },
        { i: 'wheel-sport', t: 'Sport Wheels', by: 'CGTrader seller', st: CG, id: '99269', u: 'https://www.cgtrader.com/3d-models/car/sport-car/sport-wheels-0fd1b16b5c3c148a9b2b7d878e985b3a', p: 20, l: 'c', ln: CGL + ' (no AI)', f: '3ds Max, Inventor; FBX, OBJ', n: 'Generic 10-spoke, separate parts.' },
        { i: 'wheel-mplex', t: 'Generic Sports Car Wheels', by: 'MPlex', st: 'Blendkit', id: '01655819-9381-4718-854c-aa0bd13df13b', u: 'https://www.blendkit.com/asset-gallery-detail/01655819-9381-4718-854c-aa0bd13df13b', p: 0, l: 'c', ln: 'Royalty free', f: 'Blender', n: 'Free; background use.' }
      ],
      setting: [
        { i: 's-garage', t: 'Auto Service Garage Interior M1', by: 'ZUREL', st: TS, id: '2515179', u: 'https://www.turbosquid.com/3d-models/auto-service-garage-interior-m1-3d-model-2515179', p: 37, l: 'c', ln: TSL, f: 'Blender 4.4 Cycles; FBX, OBJ', n: 'Unbranded garage with pit, benches and tool walls.', r: 1 },
        { i: 's-showroom', t: 'Car Exposition: Light Grid Showroom Scene', by: 'Icepun', st: TS, id: '2656778', u: 'https://www.turbosquid.com/3d-models/car-exposition-light-grid-showroom-scene-model-2656778', p: 6, l: 'c', ln: TSL, f: 'Blender 5.2 Cycles', n: 'The studio stage. Bought once, listed under EV too.', r: 1 },
        { t: 'Poly Haven garage HDRIs', by: 'Poly Haven', st: PH, id: 'auto_service, garage, autoshop_01', u: 'https://polyhaven.com/a/auto_service', p: 0, l: 'o', ln: 'CC0', f: 'EXR/HDR, 16K', n: 'Workshop lighting and reflections.' }
      ],
      props: [
        { i: 'p-workshop', t: 'Auto Service and Tire Workshop Equipment Bundle', by: 'Adam Coss', st: TS, id: '2660078', u: 'https://www.turbosquid.com/3d-models/auto-service-and-tire-workshop-equipment-bundle-10-models-3d-model-2660078', p: 40, w: 50, l: 'c', ln: TSL, f: 'Blender; glTF', n: 'Wheel rack, balancer, tyre changer, lift, jack, cabinet, bench.', r: 1 },
        { i: 'p-tyrerack', t: 'Tyre Racking', by: 'ahammodullah', st: TS, id: '2468609', u: 'https://www.turbosquid.com/3d-models/3d-model-tyre-racking-3d-model-2468609', p: 7, l: 'c', ln: TSL, f: 'Maya 2024, Blender 4.4; FBX, OBJ', n: '', r: 1 }
      ]
    },
    {
      key: 'ai', name: 'A.I. Infrastructure',
      lede: 'The booth panel’s server corridor and cooling plant: a Blender-native aisle, a matching site, and liquid-cooling kit from the same artist.',
      hero: [
        { i: 'ai-racks', t: 'Data Center Server Rack Collection', by: 'Y-3D', st: CG, id: '7075869', u: 'https://www.cgtrader.com/3d-models/industrial/other/data-center-server-rack-collection', p: 28, l: 'c', ln: CGL + ' (no AI)', f: 'Blender 5.1 Cycles; 3ds Max, FBX, OBJ', n: 'Racks, cabinets, storage, network hardware.', r: 1 },
        { i: 'ai-cooling', t: 'Cooling Infrastructure (pack of 20)', by: 'CGTrader seller', st: CG, id: '7623517', u: 'https://www.cgtrader.com/3d-model-packs/cooling-infrastructure', p: 7.88, w: 15.75, l: 'c', ln: CGL, f: 'PBR', n: 'In-row coolers, CDUs, CRAC units, dry coolers.', r: 1 },
        { i: 'ai-chiller', t: 'HVAC Air Cooled Chiller', by: 'CGTrader seller', st: CG, id: '5294677', u: 'https://www.cgtrader.com/3d-models/industrial/industrial-machine/hvac-air-cooled-chiller', p: 17.99, l: 'c', ln: CGL + ' (no AI)', f: 'Blender; FBX', n: 'A rooftop unit.' },
        { i: 'ai-42u', t: 'Server Rack 42U 600 mm Cabinet', by: 'CGTrader seller', st: CG, id: '2794454', u: 'https://www.cgtrader.com/3d-models/electronics/computer/server-rack-server-rack-42u-width-600mm-rack-cabinet', p: 3, l: 'c', ln: CGL, f: 'Blender', n: 'Perforated cabinet to repeat.' },
        { i: 'ai-array', t: 'Server Rack Cabinet Array', by: 'TurboSquid seller', st: TS, id: '2279353', u: 'https://www.turbosquid.com/3d-models/server-rack-cabinet-array-model-2279353', p: 99, l: 'e', ln: 'Editorial Uses Only', f: 'Blender, FBX', n: 'Not usable as is.' }
      ],
      setting: [
        { i: 's-dcaisle', t: 'Modular Data Center Aisle with Server Racks', by: 'IndustryStandard', st: TS, id: '2662483', u: 'https://www.turbosquid.com/3d-models/3d-modular-data-center-aisle-with-server-racks-2662483', p: 26, l: 'c', ln: TSL, f: 'Blender 5.2 Cycles, C4D + Redshift; FBX, OBJ', n: 'Five-bay aisle with cable routing, raised floor and containment. 8.2M polygons.', r: 1 },
        { i: 's-dcfacility', t: 'Data Center Facility Exterior and Interior with Site and Plant', by: 'Amer04', st: TS, id: '2619834', u: 'https://www.turbosquid.com/3d-models/3d-data-center-facility-exterior-and-interior-with-site-and-plant-model-2619834', p: 40, l: 'c', ln: TSL, f: 'Blender 5.1 Cycles; USD, FBX, glTF', n: 'Building, site and rooftop plant at real scale.', r: 1 },
        { i: 's-dcarea', t: 'Data Center Area', by: 'ALPHA3DST', st: TS, id: '2294977', u: 'https://www.turbosquid.com/3d-models/3d-data-center-area-model-2294977', p: 480, l: 'c', ln: TSL, f: 'C4D + V-Ray, Blender 2.91; FBX, OBJ', n: '10.6M polygons.' }
      ],
      props: [
        { i: 'p-coolkit', t: 'Data Center AI Rack and Liquid Cooling Equipment Kit', by: 'Amer04', st: TS, id: '2605867', u: 'https://www.turbosquid.com/3d-models/data-center-ai-rack-and-liquid-cooling-equipment-kit-model-2605867', p: 39, l: 'c', ln: TSL, f: 'Blender 5.1, USD; FBX, glTF', n: '18 pieces: rack, CDUs, manifold, rear-door exchanger. Matches the facility.', r: 1 },
        { i: 'p-cabletray', t: 'Modular Data Center Wire Mesh Cable Tray Kit', by: 'chivi3d', st: TS, id: '2655488', u: 'https://www.turbosquid.com/3d-models/3d-model-modular-data-center-wire-mesh-cable-tray-kit-2655488', p: 42, l: 'c', ln: TSL, f: 'Blender 5.1 Cycles; glTF, FBX', n: 'Brand-free basket tray, pre-routed cables.', r: 1 },
        { i: 'p-gpukit', t: 'AI Data Center Kit: Liquid-Cooled GPU Server Racks', by: 'Marzoni', st: TS, id: '2656946', u: 'https://www.turbosquid.com/3d-models/ai-data-center-kit-liquidcooled-gpu-server-racks-and-containment-model-2656946', p: 39, l: 'c', ln: TSL, f: 'Blender 5.2 Cycles; glTF, FBX', n: '23 modular pieces with containment.', r: 1 }
      ]
    }
  ];

  var LIBRARY = [
    {
      key: 'lighting', name: 'Lighting',
      lede: 'Free CC0 skies and studios cover nearly everything; paid skies only where 20K+ resolution is wanted.',
      items: [
        { i: 'l-phstudio', t: 'Poly Haven studio, sky and industrial HDRIs', by: 'Poly Haven', st: PH, id: 'studio_small_09, photo_studio_loft_hall, empty_warehouse_01, industrial_workshop_foundry, kloofendal_48d_partly_cloudy_puresky', u: 'https://polyhaven.com/hdris', p: 0, l: 'o', ln: 'CC0', f: 'EXR/HDR, 16K–24K', n: 'Studio and sky lighting for every industry.', r: 1 },
        { i: 'l-redlight', t: 'RedLight Studio Kit', by: 'Red Engine Animation Studios', st: SH, id: '265736', u: 'https://superhivemarket.com/products/redlight-studio-kit', p: 29.99, l: 'o', ln: 'GPL', f: 'Blender 4.5–5.2', n: '60 studio rigs, gobos, backdrops, IES. Author rigs, save them, append headless.' },
        { i: 'l-setscene', t: 'Set the Scene', by: 'Rasheed’s Edit', st: SH, id: '264547', u: 'https://superhivemarket.com/products/set-the-scene', p: 19, l: 'o', ln: 'GPL', f: 'Blender 4.2–5.2', n: '39 rigs and infinity-curve sets.' },
        { i: 'l-hdriskies', t: 'HDRI Sky 952 (and the HDRI Skies range)', by: 'HDRI Skies', st: 'HDRI Skies', id: 'hdri_sky_952', u: 'https://hdri-skies.com/hdri-skies/hdri-sky-952/', p: null, pt: '€10 each', l: 'c', ln: 'Royalty-free; commercial, film and video allowed', f: 'HDR, 20K', n: '20K skies where Poly Haven’s 16K is not enough.' },
        { t: 'HDRI Mega Pack 600', by: 'HDRMaps', st: 'HDRMaps', id: 'hdri-mega-pack-600', u: 'https://hdrmaps.com/bundles/hdri-mega-pack-600/', p: null, pt: '€149', l: 'c', ln: 'Royalty-Free, Professional', f: 'HDR, up to 29K', n: 'Promotional and video use explicitly allowed.' }
      ]
    },
    {
      key: 'materials', name: 'Materials & scans',
      lede: 'Real powder-coat scans exist free under CC0. No ready-made powder-coat shader exists for Blender, so the studio builds its own on top of them.',
      items: [
        { t: 'Powder-coat material, built in-house', by: 'Orange peel, hammertone and wrinkle finishes', st: 'In-house', id: '—', p: 0, l: 'b', ln: 'Built in-house', f: 'Blender node group, kept as a library asset', n: 'Noise and Voronoi relief over the scanned base, with clearcoat and metallic flake.', r: 1 },
        { i: 'm-ambient', t: 'ambientCG powder-coated and painted metal', by: 'ambientCG', st: 'ambientCG', id: 'Metal027, Metal028, Metal029, PaintedMetal004, Concrete034, Gravel043', u: 'https://ambientcg.com/view?id=Metal027', p: 0, l: 'o', ln: 'CC0', f: 'PBR maps to 8K (concrete 16K)', n: 'Real powder-coated steel scans.', r: 1 },
        { i: 'm-phtex', t: 'Poly Haven metal, concrete, asphalt and ground', by: 'Poly Haven', st: PH, id: 'blue_metal_plate, painted_metal_shutter, concrete_floor_worn_001, asphalt_04, gravel_floor_03, grass_ground, farm_soil', u: 'https://polyhaven.com/textures', p: 0, l: 'o', ln: 'CC0', f: 'PBR maps to 16K', n: 'Floors and grounds for every setting.', r: 1 },
        { i: 'm-carpaint', t: 'Car Paint Studio', by: 'Apetown Art', st: SH, id: '263818', u: 'https://superhivemarket.com/search?search=Car+Paint+Studio', p: 10, l: 'o', ln: 'GPL', f: 'Blender 5.0–5.2', n: 'Metallic flake, clearcoat and orange peel: a reference for the powder-coat build.', r: 1 },
        { i: 'm-megascans', t: 'Megascans on Fab: Painted Metal, Scratched Painted Metal', by: 'Quixel', st: FAB, id: 'af71bbad-32f6-4562-9a35-1af71b378f82, ef4f6dd7-4d8d-4a59-b0cf-ac12edbdc2cf', u: 'https://www.fab.com/listings/af71bbad-32f6-4562-9a35-1af71b378f82', p: 0, l: 'c', ln: FABL, f: 'Texture sets; glTF, FBX', n: 'Free. Confirm the license covers rendered video in the account before use.', uv: 1 },
        { i: 'm-pallet', t: 'Wooden Pallet (Megascans)', by: 'Quixel', st: FAB, id: '2f378c98-78f4-49cc-a45d-97b9b536efd6', u: 'https://www.fab.com/listings/2f378c98-78f4-49cc-a45d-97b9b536efd6', p: 0, l: 'c', ln: FABL, f: 'FBX, glTF, USDZ', n: 'A scanned pallet for every shipping shot.' },
        { i: 'm-poliigon', t: 'Smooth Powder Coating Texture, Black', by: 'Poliigon', st: 'Poliigon', id: '8117', u: 'https://www.poliigon.com/texture/smooth-powder-coating-texture-black/8117', p: null, pt: '$27/mo subscription', l: 'c', ln: 'Commercial License (Individual)', f: 'PBR maps, 1K', n: 'Only 1K: reference, not production.' }
      ]
    },
    {
      key: 'tools', name: 'Blender tools',
      lede: 'The studio drives Blender from scripts, so a tool counts only if its result is ordinary geometry or a Geometry Nodes modifier that renders headless.',
      items: [
        { t: 'Profile sweep, built in-house', by: 'Geometry Nodes Curve to Mesh', st: 'In-house', id: '—', p: 0, l: 'b', ln: 'Built in-house', f: 'Blender 5.x, scriptable', n: 'Sweeps a profile along a path with UVs, caps and mitres: extrusions, rails, louvres.', r: 1 },
        { i: 't-pipes', t: 'Pipe Systems Generator', by: 'Samuel’s Procedural Tools', st: SH, id: '185897', u: 'https://superhivemarket.com/products/pipe-systems', p: 12, l: 'o', ln: 'GPL; buy the commercial tier', f: 'Blender 3.5–5.1', n: 'Geometry Nodes pipes with flanges and UVs.', r: 1 },
        { i: 't-geoscatter', t: 'Geo-Scatter 5.6', by: 'bd3d', st: SH, id: '156436', u: 'https://superhivemarket.com/products/scatter', p: 99, l: 'o', ln: 'GPL, with a royalty-free asset EULA', f: 'Blender 2.83–5.3', n: 'Scatter that renders headless. Was $49.50 in a sale ending 2 December.', r: 1 },
        { i: 't-bagapie', t: 'BagaPie', by: 'f12studio', st: 'Blender Extensions', id: 'bagapie', u: 'https://extensions.blender.org/add-ons/bagapie/', p: 0, l: 'o', ln: 'GPL-3.0-or-later', f: 'Blender 5.0+', n: '50+ Geometry Nodes tools: scatter, arrays, ivy.', r: 1 },
        { t: 'Flamenco', by: 'Blender Foundation', st: 'blender.org', id: 'flamenco', u: 'https://flamenco.blender.org', p: 0, l: 'o', ln: 'GPL-3.0', f: 'Self-hosted render manager', n: 'Queues headless turntable renders across machines.', r: 1 },
        { i: 't-turntable', t: 'Turntable Camera', by: 'Blender Extensions', st: 'Blender Extensions', id: 'turntable-camera', u: 'https://extensions.blender.org/add-ons/turntable-camera/', p: 0, l: 'o', ln: 'GPL-3.0+', f: 'Blender 4.2+', n: 'Turntable keyframes; probably callable from scripts.', uv: 1 },
        { i: 't-batchcam', t: 'Batch Render Cameras', by: 'Blender Extensions', st: 'Blender Extensions', id: 'batch-camera-render', u: 'https://extensions.blender.org/add-ons/batch-camera-render/', p: 0, l: 'o', ln: 'GPL-3.0+', f: 'Blender 4.2+', n: 'Renders several cameras in one run.' },
        { i: 't-pipeify', t: 'Pipeify', by: 'ATDIGIT', st: SH, id: '247052', u: 'https://superhivemarket.com/search?search=Pipeify', p: 14.99, l: 'o', ln: 'GPL', f: 'Blender 4.2–5.0', n: 'Pipes and cables as modifiers.', uv: 1 },
        { i: 't-geocables', t: 'Cables: Geocables', by: 'Amandeep', st: SH, id: '174172', u: 'https://superhivemarket.com/products/geocables', p: 6.99, w: 9.99, l: 'o', ln: 'GPL', f: 'Blender 3.6–5.1', n: 'Cable runs for data-centre and EV shots.' },
        { i: 't-curvebasher', t: 'Curve Basher', by: 'Armored Colony', st: SH, id: '165402', u: 'https://superhivemarket.com/products/curvebasher', p: 19, l: 'o', ln: 'GPL', f: 'Blender 4.2–5.2', n: 'Wire and kitbash along curves; an authoring aid.' }
      ]
    }
  ];

  /* ---- what has been bought ---------------------------------------------- */
  /* The permanent record. One entry per product bought, keyed by its code: the
     image name in img/ (e.g. 'appl-washdry'); an item with no image uses 'x-'
     plus its title in lowercase with dashes (e.g. 'x-poly-haven-site-props').
       d     date bought, YYYY-MM-DD
       paid  US dollars as charged (null if not in dollars; then say so in ref)
       ref   order or receipt number, and anything worth keeping
     Add entries after each purchase round. A bought product can't be ticked. */

  var BOUGHT = {
  };

  /* ---- the shopping list ------------------------------------------------- */
  /* One shared list: everyone with the link sees the same ticks and can change
     them. The list lives in the nordson-picks Worker (ascend/portal/workers/);
     each tick or untick is sent as it happens, and the page re-reads the list
     every 15 seconds and whenever it comes back into view. If the list can't be
     reached the page says so and locks the boxes; it never shows a guess.    */

  var LIC = { c: 'Commercial', o: 'Open', e: 'Editorial only', b: 'In-house' };
  var PICKS = 'https://nordson-picks.jacob-780.workers.dev/picks';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(v, cents) {
    if (v === 0 && !cents) return 'Free';
    var whole = !cents && Math.round(v * 100) % 100 === 0;
    return '$' + v.toLocaleString('en-US', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 });
  }
  function priceOf(x) { return x.l === 'b' ? 'In-house' : (x.p == null ? x.pt : money(x.p)); }
  function code(x) { return x.i || 'x-' + x.t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function buyable(x) { return x.l !== 'b' && x.l !== 'e'; }
  function got(x) { return BOUGHT[x.c]; }
  function tickable(x) { return buyable(x) && !got(x); }
  function when(d) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || '');
    return m ? +m[3] + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m[2] - 1] + ' ' + m[1] : String(d);
  }

  /* every product once, in page order, with the section it first appears in */
  var ALL = [], byCode = {};
  function add(x, sec) { x.c = code(x); if (!byCode[x.c]) { byCode[x.c] = { x: x, sec: sec }; ALL.push(byCode[x.c]); } }
  INDUSTRIES.forEach(function (s) { s.hero.concat(s.setting, s.props).forEach(function (x) { add(x, s.name); }); });
  LIBRARY.forEach(function (s) { s.items.forEach(function (x) { add(x, s.name); }); });

  /* a BOUGHT key that matches no product is a typo: say so, don't drop it quietly */
  Object.keys(BOUGHT).forEach(function (k) {
    if (!byCode[k]) console.error('BOUGHT: no product has the code "' + k + '"');
  });

  var picked = {}, ready = false, problem = '', busy = 0;
  function take(codes) {
    picked = {};
    codes.forEach(function (c) { if (byCode[c] && tickable(byCode[c].x)) picked[c] = 1; });
  }
  /* old links carried ticks in ?pick=; the shared list replaces them */
  if (/[?&]pick=/.test(location.search)) {
    try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}
  }

  function pickedCodes() { return ALL.filter(function (e) { return picked[e.x.c]; }).map(function (e) { return e.x.c; }); }
  function sum(items) {
    var t = 0, extra = [], done = {};
    items.forEach(function (x) {
      if (!picked[x.c] || done[x.c]) return;
      done[x.c] = 1;
      if (x.p == null) extra.push(x.pt); else t += x.p;
    });
    return { t: t, extra: extra, n: Object.keys(done).length };
  }
  function spent(items) {
    var t = 0, n = 0, other = [], done = {};
    items.forEach(function (x) {
      var b = got(x);
      if (!b || done[x.c]) return;
      done[x.c] = 1; n++;
      if (b.paid == null) other.push(x.t); else t += b.paid;
    });
    return { t: t, n: n, other: other };
  }

  /* ---- at a glance: one tile per industry -------------------------------- */

  var TILES = INDUSTRIES.map(function (s) {
    return { key: s.key, name: s.name, items: s.hero.concat(s.setting, s.props) };
  });
  TILES.push({ key: LIBRARY[0].key, name: 'Lighting, materials & tools', items: LIBRARY.reduce(function (a, s) { return a.concat(s.items); }, []) });

  function tile(T) {
    var on = [], seen = {};
    T.items.forEach(function (x) { if (picked[x.c] && !seen[x.c]) { seen[x.c] = 1; on.push(x); } });
    T.items.forEach(function (x) { if (got(x) && !seen[x.c]) { seen[x.c] = 1; on.push(x); } });
    var built = T.items.filter(function (x) { return x.l === 'b'; });
    var pics = on.filter(function (x) { return x.i; });
    var s = sum(T.items), b = spent(T.items), shown = pics.slice(0, pics.length > 6 ? 5 : 6);
    var cells = shown.map(function (x) {
      return '<span class="th' + (got(x) ? ' got' : '') + '"><img src="img/' + esc(x.i) + '.jpg" alt="" loading="lazy"></span>';
    }).join('');
    if (pics.length > 6) cells += '<span class="th more">+' + (pics.length - 5) + ' more</span>';
    var count = [s.n ? s.n + ' ticked' : '', b.n ? b.n + ' bought' : ''].filter(Boolean).join(' · ');
    if (built.length) count += (count ? ' · ' : '') + built.map(function (x) { return x.t.replace(/, built in-house$/, '').toLowerCase(); }).join(', ') + ' built in-house';
    return '<a class="tile" href="#' + T.key + '">' +
      '<span class="tile-h"><span>' + esc(T.name) + '</span><span class="tile-p">' + esc(money(s.t, true)) + '</span></span>' +
      '<span class="thumbs' + (shown.length < 3 ? ' flat' : '') + '">' + (cells || '<span class="th none">Nothing ticked</span>') + '</span>' +
      '<span class="tile-c">' + esc(count) + '</span></a>';
  }

  /* ---- cards ------------------------------------------------------------- */

  function card(x) {
    var link = x.u ? '<a href="' + esc(x.u) + '">' : '', end = x.u ? '</a>' : '';
    var ph = x.i
      ? '<div class="ph">' + link + '<img src="img/' + esc(x.i) + '.jpg" alt="' + esc(x.t) + ', by ' + esc(x.by) + '" loading="lazy">' + end + '</div>'
      : '<div class="ph none">' + esc(x.l === 'b' ? 'Built in-house' : x.st + ' collection') + '</div>';
    var price = '<span class="price">' + esc(priceOf(x)) + (x.w ? '<span class="was">' + esc(money(x.w)) + '</span>' : '') + '</span>';
    var b = got(x);
    var pick = b
      ? '<span class="pick got">Bought ' + esc(when(b.d)) + ' · ' + esc(b.paid == null ? 'see record' : money(b.paid, true)) + '</span>'
      : buyable(x)
      ? '<label class="pick"><input type="checkbox" disabled data-k="' + esc(x.c) + '"' + (picked[x.c] ? ' checked' : '') + '>' + price + '</label>'
      : '<span class="pick off">' + price + '</span>';
    return '<article class="card' + (b ? ' got' : picked[x.c] ? ' on' : '') + '" data-k="' + esc(x.c) + '">' + ph +
      '<div class="body">' +
      '<div class="t">' + link + esc(x.t) + end + '</div>' +
      '<div class="by">' + esc(x.by) + (x.st && x.st !== 'In-house' ? ' · ' + esc(x.st) : '') + '</div>' +
      (x.id && x.id !== '—' ? '<div class="pid">' + esc(x.st) + ' ' + esc(x.id) + '</div>' : '') +
      (x.n ? '<div class="note">' + esc(x.n) + '</div>' : '') +
      '<div class="fmt">' + esc(x.f) + '</div>' +
      (x.uv ? '<div class="unv">Check on the listing</div>' : '') +
      '<div class="meta">' + pick + '<span class="lic lic-' + x.l + '" title="' + esc(x.ln) + '">' + esc(LIC[x.l]) + '</span></div>' +
      '</div></article>';
  }
  function group(title, items) {
    return '<div class="group"><h3>' + esc(title) + '</h3><div class="grid">' + items.map(card).join('') + '</div></div>';
  }

  document.getElementById('sections').innerHTML =
    INDUSTRIES.map(function (s) {
      return '<section class="band" id="' + s.key + '"><div class="wrap">' +
        '<div class="head"><h2>' + esc(s.name) + '</h2><span class="sum" data-sec="' + s.key + '"></span></div>' +
        '<p class="lede">' + esc(s.lede) + '</p>' +
        group('Main model', s.hero) + group('Setting', s.setting) + group('Props', s.props) +
        '</div></section>';
    }).join('') +
    LIBRARY.map(function (s) {
      return '<section class="band" id="' + s.key + '"><div class="wrap">' +
        '<div class="head"><h2>' + esc(s.name) + '</h2><span class="sum" data-sec="' + s.key + '"></span></div>' +
        '<p class="lede">' + esc(s.lede) + '</p>' +
        '<div class="grid">' + s.items.map(card).join('') + '</div></div></section>';
    }).join('');

  var SECTIONS = INDUSTRIES.map(function (s) { return { key: s.key, items: s.hero.concat(s.setting, s.props) }; })
    .concat(LIBRARY.map(function (s) { return { key: s.key, items: s.items }; }));

  /* ---- everything that follows the ticks --------------------------------- */

  function tally(s) {
    return money(s.t, true) + (s.extra.length ? ' + ' + s.extra.join(' + ') : '');
  }

  function refresh() {
    var all = sum(ALL.map(function (e) { return e.x; }));

    document.getElementById('mosaic').innerHTML = TILES.map(tile).join('');

    SECTIONS.forEach(function (S) {
      var s = sum(S.items), b = spent(S.items);
      document.querySelector('[data-sec="' + S.key + '"]').textContent =
        [s.n ? s.n + ' ticked · ' + tally(s) : 'Nothing ticked', b.n ? b.n + ' bought' : ''].filter(Boolean).join(' · ');
    });

    Array.prototype.forEach.call(document.querySelectorAll('.card[data-k]'), function (c) {
      var k = c.getAttribute('data-k');
      c.classList.toggle('on', !!picked[k] && !c.classList.contains('got'));
      var box = c.querySelector('input');
      if (box) { box.checked = !!picked[k]; box.disabled = !ready; }
    });

    document.getElementById('buyrows').innerHTML = ALL.filter(function (e) { return picked[e.x.c]; }).map(function (e) {
      var x = e.x;
      return '<tr><td class="sec" data-l="Section">' + esc(e.sec) + '</td>' +
        '<td data-l="Item">' + (x.u ? '<a href="' + esc(x.u) + '">' + esc(x.t) + '</a>' : esc(x.t)) + '</td>' +
        '<td data-l="Store">' + esc(x.st) + '</td>' +
        '<td class="id" data-l="Product ID">' + esc(x.id) + '</td>' +
        '<td class="n" data-l="Price">' + esc(priceOf(x)) + '</td></tr>';
    }).join('');
    document.getElementById('buytotal').textContent = tally(all);
    document.getElementById('buylabel').textContent = 'Total, ' + all.n + (all.n === 1 ? ' item' : ' items');
    var spend = spent(ALL.map(function (e) { return e.x; }));
    document.getElementById('tally').innerHTML = problem
      ? '<span class="msg warn">' + esc(problem) + '</span>'
      : !ready
      ? '<span class="msg">Loading the shared list…</span>'
      : esc(tally(all)) + ' <span>' + all.n + (all.n === 1 ? ' item' : ' items') + ' ticked' +
        (spend.n ? ' · ' + esc(money(spend.t, true)) + ' bought' : '') + '</span>';

    var gotRows = ALL.filter(function (e) { return got(e.x); }).sort(function (a, b) { var p = got(a.x).d, q = got(b.x).d; return p < q ? -1 : p > q ? 1 : 0; });
    document.getElementById('bought').hidden = !gotRows.length;
    document.getElementById('gotrows').innerHTML = gotRows.map(function (e) {
      var x = e.x, b = got(x);
      return '<tr><td data-l="Date">' + esc(when(b.d)) + '</td>' +
        '<td data-l="Item">' + (x.u ? '<a href="' + esc(x.u) + '">' + esc(x.t) + '</a>' : esc(x.t)) + '</td>' +
        '<td data-l="Store">' + esc(x.st) + '</td>' +
        '<td class="id" data-l="Product ID">' + esc(x.id) + '</td>' +
        '<td class="id" data-l="Order">' + esc(b.ref || '') + '</td>' +
        '<td class="n" data-l="Paid">' + esc(b.paid == null ? 'see order' : money(b.paid, true)) + '</td></tr>';
    }).join('');
    document.getElementById('gotlabel').textContent = 'Spent, ' + spend.n + (spend.n === 1 ? ' item' : ' items') + (spend.other.length ? ' (plus ' + spend.other.length + ' not in dollars)' : '');
    document.getElementById('gottotal').textContent = money(spend.t, true);
  }

  /* ---- the shared list --------------------------------------------------- */

  function call(opts) {
    return fetch(PICKS, Object.assign({ cache: 'no-store' }, opts)).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (b) {
        if (!r.ok || !Array.isArray(b.codes)) throw new Error(b.error || 'the list answered ' + r.status);
        return b.codes;
      });
    });
  }
  function load() {
    if (busy) return;
    call().then(function (codes) {
      if (busy) return;
      take(codes); ready = true; problem = ''; refresh();
    }, function (err) {
      ready = false;
      problem = 'Couldn’t reach the shared list (' + err.message + '). Ticks are locked until it’s back; reload to try again.';
      refresh();
    });
  }

  document.getElementById('sections').addEventListener('change', function (ev) {
    var k = ev.target.getAttribute && ev.target.getAttribute('data-k');
    if (!k || !ready) return;
    var on = ev.target.checked;
    if (on) picked[k] = 1; else delete picked[k];
    refresh();
    busy++;
    call({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: k, on: on }) })
      .then(function (codes) { busy--; if (!busy) take(codes); problem = ''; refresh(); },
        function (err) {
          busy--;
          if (on) delete picked[k]; else picked[k] = 1;
          problem = 'That tick wasn’t saved (' + err.message + '). Try again.';
          refresh();
        });
  });

  load();
  setInterval(function () { if (!document.hidden) load(); }, 15000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) load(); });

  var share = document.getElementById('share');
  share.addEventListener('click', function () {
    var url = location.origin + location.pathname;
    function done(t) { share.textContent = t; setTimeout(function () { share.textContent = 'Copy link'; }, 2500); }
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { done('Link copied'); }, function () { done('Copy from address bar'); });
    else done('Copy from address bar');
  });

  refresh();

  /* the site's ground switch, same storage key as index.html */
  var root = document.documentElement, btn = document.getElementById('ground');
  function now() {
    var c = root.getAttribute('data-theme');
    if (c === 'dark' || c === 'light') return c;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  function label() { btn.textContent = now() === 'dark' ? 'Light ground' : 'Dark ground'; }
  label();
  btn.addEventListener('click', function () {
    var next = now() === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('jhs-stock', next); } catch (e) {}
    label();
  });
}());
