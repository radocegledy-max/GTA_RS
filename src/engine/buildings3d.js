import {houseLayout} from './houseSurvey.js';
import {wallParts73,partBays73,attic73,start73,trim73,plain73,finish73} from './floors73.js';
import {buildingApron53,apronFirst53} from './apron53.js';
import {wallInfill} from './wallInfill.js';
import {wall76,bays76,details76,finish76} from './facades76.js';
import {loggia85} from './loggias85.js';
import {face79,over79,extras79} from './halls79.js';
import {renderAerialStructures} from './aerialStructures.js';
import {renderRimavaWorks116} from './rimavaWorks116.js';
import {renderCommercialFront160} from './commercialFronts160.js';
import {renderKosickaIndustrial161,renderShellCanopy161,renderRisoSolarRoof161} from './kosickaIndustrial161.js';
import {infillGlass53} from './infillGlass53.js';
import {wallOpenings55} from './wallOpenings55.js';
import {wallOpenings60} from './wallOpenings60.js';
import {renderEntryPorch53} from './entryPorches53.js';
import doorEdges90 from '../data/rs-door-edges90.json' with {type:'json'};
import {renderTormas5273} from './tormas5273.js';
import {renderPumpShop} from './kosickaPump.js';
import {renderWestWorks} from './westWorks.js';
import {narcisovaApron} from './narcisovaApron.js';
import {yardFace2058} from './yard2058.js';
import {renderRoofPairs116} from './roofPairs116.js';
import {yardFront104} from './yard104.js';
import {mlynska2147} from './mlynska2147.js';
import {fucikova108} from './fucikova108.js';
import {sedliackaRoof105} from './sedliacka105.js';
import {hatvanihoLights103} from './hatvaniho103.js';
import {renderOpenSite102} from './openSites102.js';
import {dukel2770} from './dukel2770.js';
import {centralStacks101} from './centralStacks101.js';
import {renderKupelnaCourt} from './kupelnaCourt99.js';
import {skolskaRoof98,skolskaStacks98} from './skolska98.js';
import {zeleznicnaRoof97} from './zeleznicna97.js';
import {zeleznicnaStacks93} from './zeleznicna93.js';
import {porchCollider92,renderOkruzna92} from './okruzna92.js';
import {stacks91,houseFront91} from './houseSurvey91.js';
import {mikszath88,mikszathWing88} from './mikszath88.js';
import {flues87} from './flues87.js';
import {renderWestDoors86} from './westDoors86.js';
import {trznaHip85,trznaWall85} from './trzna85.js';
import {renderCloudRoof90} from './cloudRoofs90.js';
import {renderKupelna84} from './kupelna84.js';
import {cornerCaps83,cornerWall83} from './cornerHips83.js';
import {courtFace82,courtRoof82} from './courtyards82.js';
import {kubanyhoStacks81} from './housePitches81.js';
import {renderOffice2795} from './office2795.js';
import {renderWorkshop2800} from './workshop2800.js';
import {renderUtility2801} from './utility2801.js';
import {renderCourt90} from './court90.js';
import {novaRoof87} from './nova87.js';
import {freshFace80,freshRoof80} from './fresh80.js';
import {markusaStacks79} from './markusaStacks79.js';
import {roofStacks77} from './roofStacks77.js';
import {mikszathaMast76} from './mikszathaMast76.js';
import {markusaArray75} from './markusaArray75.js';
import {markusaMast74} from './markusaMast74.js';
import {roofDetails73,plantBays73} from './roofDetails73.js';
import {cintorinskaEntry71,houseAerials71} from './cintorinska71.js';
import {ground70,frontage70,gablePaint70} from './houseFronts70.js';
import {renderRoof67} from './roofFixes67.js';
import {houseFace69,renderFeature69} from './houseFeatures69.js';
import {houseGround68,houseTrim68,housePitch68} from './housePitches68.js';
import {renderBalconyEnd66} from './balconyEnds66.js';
import {houseSide67,sideTrim67} from './houseSides67.js';
import {okruznaWall121} from './okruzna121.js';
import {dobsinskeho119} from './dobsinskeho119.js';
import {renderMlynska3195} from './mlynska3195.js';
import {renderMlynska3160,mlynskaRing3160} from './mlynska3160.js';
import {renderSkolska2021,skolskaRing2021} from './skolska2021.js';
import {renderSkolska2781} from './skolska2781.js';
import {renderSkolska2784} from './skolska2784.js';
import {renderWorkshop2790,workshopRing2790} from './workshop2790.js';
import {renderYard2789,yardRing2789} from './yard2789.js';
import {renderSfos3131} from './sfos3131.js';
import {renderNarcisovaSolar} from './narcisovaSolar.js';
import {renderNarcisovaWorks} from './narcisovaWorks.js';
import {renderNarcisova} from './narcisova.js';
import {renderHall3130} from './hall3130.js';
import {renderTrzna2775} from './trzna2775.js';
import {renderPivovarska136,ground136} from './pivovarska136.js';
import {renderTomasovska135,ground135} from './tomasovska135.js';
import {renderTolsteho134,ground134} from './tolsteho134.js';
import {renderTolsteho133,ground133} from './tolsteho133.js';
import {renderPutru132,ground132} from './putru132.js';
import {renderMladeze131,ground131} from './mladeze131.js';
import {renderNova130,ground130} from './nova130.js';
import {renderKrajna129,ground129} from './krajna129.js';
import {renderZahradnicka128,ground128} from './zahradnicka128.js';
import {renderGorkeho127,ground127} from './gorkeho127.js';
import {renderTrzna125,ground125} from './trzna125.js';
import {renderKrala124,ground124} from './krala124.js';
import {renderOkruzna123,ground123} from './okruzna123.js';
import {renderTomasova122,ground122} from './tomasova122.js';
import {renderTrzna117} from './trzna117.js';
import {houseFace66,housePitch66} from './houseFronts66.js';
import {renderBottova65} from './bottova65.js';
import {renderWestYard75} from './westYard75.js';
import {renderYards68} from './yards68.js';
import {renderWestCourt76} from './westCourt76.js';
import {renderYardWing66} from './yardWing66.js';
import {renderCemetery69} from './cemetery69.js';
import {renderYard64} from './yard64.js';
import {renderInnerYards67} from './innerYards67.js';
import {renderHouseFront62} from './houseFronts62.js';
import {renderWhiteGable66} from './whiteGable66.js';
import {renderHostinskeho65} from './hostinskeho65.js';
import {courtCollision2758} from './kupelna2758.js';
import {renderKupelna64} from './kupelna64.js';
import {renderInstitute71} from './institute71.js';
import {renderNova74} from './nova74.js';
import {renderService64} from './service64.js';
import {renderYardFace63,renderYardRoof63,yardShell63} from './yard63.js';
import {renderDelivery63,lockerCollider63} from './delivery63.js';
import {renderKupelna61b} from './kupelna61b.js';
import {renderNorthCourts62} from './northCourts62.js';
import {renderPlantFace62,renderPlantRoof62} from './plant62.js';
import {renderPlantFace62b,renderPlantRoof62b} from './plant62b.js';
import {renderLink62} from './link62.js';
import {renderHouseFront61} from './houseFronts61.js';
import {sedliacka97} from './sedliacka97.js';
import {barrel94} from './barrel94.js';
import {renderHouseAerials61} from './houseAerials61.js';
import {dukelMast91} from './dukelMast91.js';
import {renderMeasuredStacks63} from './measuredStacks63.js';
import {renderZeleznicna65} from './zeleznicna65.js';
import {renderPlantFace61,renderPlantRoof61} from './plant61.js';
import {renderDostojevskeho60} from './dostojevskeho60.js';
import {renderHurbanova2629} from './hurbanova2629.js';
import {renderHurbanova60} from './hurbanova60.js';
import {renderBuFront60} from './housesBu60.js';
import {renderPlantFace60,renderPlantRoof60} from './plant60.js';
import {renderRoofLights60} from './roofLights60.js';
import {serviceDoor63} from './estateFacades63.js';
import {renderWest64} from './estateFacades64.js';
import {serviceDoor62} from './estateFacades62.js';
import {sedliackaShell151} from './sedliacka151.js';
import {novomeskehoShell150,novomeskehoDeck150} from './novomeskeho150.js';
import {kraskovaShell149} from './kraskova149.js';
import {pairShell148,pairLoggia148} from './paired148.js';
import {rear147,entry147} from './estateApproaches147.js';
import {schoolBay60,skolskaEntry131,entry878,plinth878,collision878,has878} from './estateFacades60.js';
import {mladezeWall89,mladezeRoof89,mladezeTiles89} from './mladeze89.js';
import {renderEstateDeck59,schoolBay59,lowWing59,mladezeRoof59} from './estateFacades59.js';
import {foldedAttic60} from './foldedRoofs60.js';
import {renderAnnexHallFace59,renderAnnexHallRoof59} from './annexHalls59.js';
import {renderCourtGate59} from './courtGates59.js';
import {renderMarketBay59,renderMarketRoof59} from './market59.js';
import {renderPlantFace59,renderPlantRoof59} from './plant59.js';
import {renderYard92} from './yard92.js';
import {renderCukrovarska59} from './cukrovarska59.js';
import {renderPlantFace58b,renderPlantRoof58b} from './plant58b.js';
import {renderMarkusa58} from './markusa58.js';
import {renderMarkusaFace58} from './markusaRoofs58.js';
import {renderPlatforms58,renderIndustrialFace58,renderIndustrialRoof58} from './industrial58.js';
import {renderHouseFront58} from './houseFronts58.js';
import {trznaSign93} from './trznaSign93.js';
import {renderHouseFront57} from './houseFronts57.js';
import {renderIndustrialFace57,renderIndustrialRoof57} from './industrial57.js';
import {renderWestDetails57} from './westSections57.js';
import {renderHouseDetails56} from './houseFronts56.js';
import {renderCentreFace56,renderCentreDeck56} from './centreFaces56.js';
import {renderCukrovarska93} from './cukrovarska93.js';
import {renderOpenLot56} from './garageBanks56.js';
import {hviezdaRoof73} from './hviezda73.js';
import {renderWorkshopFace56,renderWorkshopRoof56,renderWorkshopDetails56} from './workshop56.js';
import {povstaniaRoof59} from './povstania59.js';
import {renderWorksFace56b,renderWorksRoof56b} from './works56b.js';
import {renderPlant56b} from './plant56b.js';
import {renderHouseDetails55} from './houseFronts55.js';
import {renderMlynska2104} from './mlynska2104.js';
import {worksFace106} from './mlynskaWorks106.js';
import {renderMlynskaFace55,renderMlynskaRoof55,mlynskaShell55} from './mlynska55.js';
import {renderWestSections55} from './westSections55.js';
import {renderStreetFace55,renderStreetRoof55} from './streetSurvey55.js';
import {renderManor65} from './manor65.js';
import {renderGarageEnds86} from './garageEnds86.js';
import {courtShell130,renderCourt130} from './malohontska130.js';
import {renderMlynska78,renderMillEntry129} from './mlynska78.js';
import {renderSkolska55} from './skolska55.js';
import {workshopShell55,renderWorkshop55,renderCentreDetails55} from './centreFronts55.js';
import {renderHouseDetails54} from './houseFronts54.js';
import {renderIndustrialFace54,renderIndustrialRoof54} from './industrial54.js';
import {renderEnclosure54} from './enclosure54.js';
import {renderCentreFace54,renderSmallRoofs54} from './smallRoofs54.js';
import {renderJanosikova94} from './janosikova94.js';
import {garageGate53,garageSide53} from './garageDetails53.js';
import {createGates78,gateTop78,plinth78,renderRoof78,wall78} from './garages78.js';
import {renderBlueHalls53} from './blueHalls53.js';
import {renderHouseDetails53} from './houseFronts53.js';
import {renderCentreFace58} from './centreFaces58.js';
import {renderCentreRoof58} from './centreRoofs58.js';
import {renderCentreRoof55,renderCentreWall55} from './centreRoofs55.js';
import {renderSmallRoofs53} from './smallRoofs53.js';
import {renderWorkshop53,renderWorkshopRoof53} from './workshop53.js';
import {renderCivicRoof54} from './civicRoofs54.js';
import {renderCivicRoof53} from './civicRoofs53.js';
import {renderPublicRoof52} from './publicRoofs52.js';
import {shell4704} from './svatoplukova4704.js';
import {renderCivicRoof58} from './civicRoofs58.js';
import {gymnasiumEdge58,gymnasiumRoof58} from './gymnasium58.js';
import {civicEquipment56} from './civicEquipment56.js';
import {civicAerials57} from './civicAerials57.js';
import {depotRecesses57} from './civicDepot57.js';
import {renderCivicFace54} from './civicFaces54.js';
import {renderCivicFace53} from './civicFaces53.js';
import {renderPublicFace52} from './publicFaces52.js';
import {renderShopRoof52} from './shops52.js';
import {renderSmallRoofs52} from './smallRoofs52.js';
import {renderOsvetaWall62} from './osveta62.js';
import {renderPublicRoof51} from './publicRoofs51.js';
import {renderPublicFace51} from './publicFaces51.js';
import {renderShelter51,renderPremises51} from './premises51.js';
import {renderSmallRoofs51} from './smallRoofs51.js';
import {renderCeska58} from './estateFacades58.js';
import {renderEstateRoof57,renderEstateLoggia57} from './estateFacades57.js';
import {dobsinskehoEntry80,dobsinskehoDeck80,dobsinskehoBlind80} from './estateApproaches80.js';
import {dobsShell88,dobsEntry88} from './estateApproaches88.js';
import {approach87,loggia87} from './estateApproaches87.js';
import {step86} from './estateApproaches86.js';
import {vestibule85,threshold85,deck85} from './estateApproaches85.js';
import {gorkehoEntry84} from './estateApproaches84.js';
import {roznavskaShell83,roznavskaCanopy83} from './estateApproaches83.js';
import {zeleznicnaDeck82,zeleznicnaDoor82,zeleznicnaGrille82} from './estateApproaches82.js';
import {janosikovaDeck79} from './estateApproaches79.js';
import {renderEstateBay56,renderEstateDeck56} from './estateFacades56.js';
import {rimavaRoof96} from './estateRimava96.js';
import {paintEstateFacades50} from './estateFacades50.js';
import {renderBottovaDormer50} from './houseFronts50.js';
import {renderSmallRoofs50} from './smallRoofs50.js';
import {renderYard50,renderYardRoof50} from './yards50.js';
import {renderDepot50,renderDepotRoof50} from './yardDepot50.js';
import {renderNorthRoof49,renderNorthFace49} from './northHalls49.js';
import {renderCentreRoof49,renderCentreWall49} from './centreRoofs49.js';
import {renderSmallRoofs49} from './smallRoofs49.js';
import {renderUtility49} from './utility49.js';
import {renderSobotkaSurvey49} from './sobotkaSurvey49.js';
import {renderUtility48} from './utility48.js';
import {renderWorkshop48,renderWorkshopRoof48} from './workshops48.js';
import {renderCentreRoof48,renderCentreWall48} from './centreRoofs48.js';
import {renderServices48,renderServicesRoof48} from './services48.js';
import {renderEstateRoofs48} from './estateSurvey48.js';
import {renderHouseLoggia48} from './houseSections48.js';
import {renderCoveredLink47} from './smallProfiles47.js';
import {renderWorkshop47} from './workshopFronts47.js';
import {renderStreetShops47} from './streetShops47.js';
import {boards47,renderRetail47,renderRetailRoof47,retailCollider47} from './retail47.js';
import {renderCentreFace57,renderCentreRoof57} from './centreFaces57.js';
import {renderRimavaRoof2350} from './rimavaCovers.js';
import {renderTompu47} from './tompu47.js';
import {renderCountyHouse46} from './countyHouse46.js';
import {walkup76} from './estateApproaches76.js';
import {westShell75} from './estateApproaches75.js';
import {courtyardShell74,cukrovarskaDeck74} from './estateApproaches74.js';
import {towerWall144,renderTowerFoot144} from './towerEnds144.js';
import {approachShell73} from './estateApproaches73.js';
import {shell90} from './estateApproaches90.js';
import {svoboduShell153,raisedEntry153} from './svobodu153.js';
import {svoboduShell72} from './estateFacades72.js';
import {janosikovaEntry159} from './janosikova159.js';
import {novomeskehoShell71} from './estateFacades71.js';
import {rimavaShell,renderRimavaAccess} from './rimavaAccess.js';
import {renderEstateCanopy} from './estateEntrances.js';
import {renderBartok46Face,renderBartok46Roof} from './bartok46.js';
import {renderSurvey46,renderSurveyRoof46} from './survey46.js';
import {renderApartmentRoofDetails} from './apartmentRoofDetails.js';
import {renderTower1874} from './tower1874.js';
import {renderCentreMall} from './centreMall.js';
import {workshop2780} from './workshop2780.js';
import {service2792} from './service2792.js';
import {trade722,tradeWall722} from './trade722.js';
import {renderCommercial45,renderCommercialRoof45} from './commercialSurvey45.js';
import {skultetyho72Roof} from './skultetyho72.js';
import {renderPavilion48} from './pavilions48.js';
import {renderServices49} from './services49.js';
import {renderCampus47} from './campus47.js';
import {renderPublicAnnex46,renderPublicRoof46} from './publicRoofs46.js';
import {renderPublicRoof45,hatvanihoShell45} from './publicRoofs45.js';
import {renderWestHomeGates,westHomeBays} from './westHomeFronts.js';
import {renderStation67} from './station67.js';
import {renderMill64} from './mill64.js';
import {renderBartok64} from './bartok64.js';
import {renderBartok} from './bartok.js';
import {renderHouseRoof44} from './houseRoofs44.js';
import {renderStreetHouse} from './streetHouses.js';
import {roof2909} from './bottova2909.js';
import {roof4657} from './office4657.js';
import {renderCivicRoof50} from './civicRoofs50.js';
import {renderCivicFace50} from './civicFaces50.js';
import {renderServiceWing81} from './serviceWing81.js';
import {renderSchoolFront} from './schoolFronts.js';
import {squarePortal80} from './squarePortal80.js';
import {hotel59Link} from './hotel59.js';
import {centreElevation,renderCentreTrim} from './centreFronts.js';
import {renderSquareDetails61} from './squareDetails61.js';
import {renderSquareDetails59,courtFacade59} from './squareDetails59.js';
import {sobotkaFactoryBays} from './sobotkaFactories.js';
import {side4450} from './sobotka4450.js';
import {sobotka4852} from './sobotka4852.js';
import {depotWall} from './sobotkaDepot.js';
import {renderSobotkaOffice} from './sobotkaOffices.js';
import {renderSobotkaWorks,westYard} from './sobotkaWorks.js';
import {renderSobotkaUtilities} from './sobotkaUtilities.js';
import {renderSobotkaManor} from './sobotkaManor.js';
import {renderDaxnera} from './daxnera.js';
import {renderRoof4516} from './roof4516.js';
import {renderAirborneRoof} from './airborneRoofs.js';
import {renderTatraRoof} from './tatraRoof.js';
import {renderRybarskaShop} from './rybarskaShop.js';
import {renderHouseSection,closeGables} from './houseSections.js';
import {renderHouseGable,renderGable} from './houseGables.js';
import {renderMeasuredFront} from './measuredFronts.js';
import measuredGates from '../data/west-gates.json' with {type:'json'};
import {westGarageDeck} from './westGarageDeck.js';
import {renderGarageSurvey} from './garageSurvey.js';
import {renderYardSections54} from './yardSections54.js';
import {renderStation} from './stationRoofs.js';
import {renderCampusRoof} from './campusRoofs.js';
import {renderReviewedRoofs} from './reviewedRoofs.js';
import {renderMinorStructure} from './minorStructures.js';
import {renderSobotkaHome,sobotkaBays} from './sobotkaHomes.js';
import {renderAmfiGate70} from './amfiGate70.js';
import {renderAmphitheatre} from './amphitheatre.js';
import {renderPurpleHouse} from './purpleHouse.js';
import {drawDostojevskehoYard} from './dostojevskehoYard.js';
import {drawChapel} from './chapel.js';
import {renderYard895} from './yard895.js';
import {drawRimavaCanopy} from './rimavaCanopy.js';
import {drawHalls2730} from './halls2730.js';
import {drawLoadingWall} from './loadingWall.js';
import {drawLoadingCanopy} from './loadingCanopy.js';
import {drawOuterHall} from './outerHalls.js';
import {buildWestRestaurant} from './westRestaurant.js';
import {renderStairs,stairOpening} from './blockStairs.js';
import {renderSlabDetails} from './slabDetails.js';
import {renderBlockRoof} from './blockRoofs.js';
import {renderNova63,fullHeightNova63} from './nova63.js';
import {industrialRoof} from './industrialRoofs.js';
import {renderCityFront42,renderCityProfile42} from './cityProfiles42.js';
import {renderBodona} from './bodona.js';
import {renderRoznavska} from './roznavska.js';
import {renderMalo} from './malo.js';
import {renderRimava} from './rimava.js';
import {renderHTower} from './hTowers.js';
import {railing} from './blockPaint.js';
import {addPassage,driveBaySupports} from './passage.js';
import {renderPlavaren90} from './plavaren90.js';
import {renderGlassPavilion90} from './glassPavilion90.js';
import {renderCivicFix90} from './civicFixes90.js';
import {renderPovstania605,renderMikszatha4573,renderHviezdoslavova1A,renderSvatoplukovaOffice} from './povstania605.js';
import {renderCityBlockEntries90,renderBlockThreshold90} from './cityBlockEntries90.js';
import {renderHouseEntryWalkway90} from './houseWalkways90.js';
import {civicPassage56} from './civicPassage56.js';
import {renderCivicEnd56,renderCivicHip56} from './civicEnds56.js';
import {blockInfo,blockEntrance} from './blockLayout.js';
import {houseEntry} from './houseSurvey.js';
import {renderAerialRoof,renderOpenShell} from './aerialBuildings.js';
import {retailLayout,retailDoor,retailPaint,retailTrim} from './retailSurvey.js';
import {tomasikovaFacade,renderTomasikovaTrim} from './tomasikova.js';
import {fucikova67} from './fucikova67.js';
import {tompovaRoof,tompovaElevation,tompovaShutters} from './tompova.js';
import {rowRoof} from './squareRoof.js';
import {elevations} from './squareElevations.js';
import {buildElevation} from './squareMasonry.js';
import {renderBartokDetail62,bartokCounter62} from './bartokDetail62.js';
import {renderHeritage62} from './heritage62.js';
import {historicElevation} from './historicFronts.js';
import { apartmentBalcony } from './apartmentBalcony.js';
import * as THREE from 'three';
import earcut from 'earcut';
import wallDetails from '../data/rs-wall-details.json' with { type: 'json' };
import { photoPaint53 } from './photoPaint53.js';
import { facadePaint53, facadeMaterial53 } from './facades53.js';
import { facadePaint63, facadeMaterial63, facadeBands63 } from './facades63.js';
import { bays64 } from './windows64.js';
import { renderHouse4050_65 } from './house4050_65.js';
import { renderHouses74, renderFace74, paint74 } from './houses74.js';
import { layout, measuredPaint, perforatedWall, registeredBays, fittedFront, isShop } from './facadePlan.js';
import { buildHouse2972 } from './house2972.js';
import {roofTint} from './roofTint.js';
import {renderRoof53} from './roofFixes53.js';
import {renderTerraceRail54} from './roofFixes54.js';
import {layoutModel56,handBays56,renderHand56} from './handModels56.js';
import {apronFirst58} from './roofFixes58.js';
import {renderGymnasium60,gymRoof60} from './gymnasium60.js';
import {renderHouse1635} from './house1635_60.js';
import {startRoof80,finishRoof80} from './overhang80.js';
import {drawKiosk84} from './kiosk84.js';
import {drawTurrets83} from './turrets83.js';
import {covering80,matt80} from './coverings80.js';
import {plinthKey80,trim80,box80,gutterPool80} from './bases80.js';
import {mark69,paint69,frame69,frames69,material69,gate69} from './wallColors69.js';

// Map shingle rows along the horizontal edge and measure V in the
// slope plane. Plan-view XZ mapping collapses near-vertical roof faces.
// A common origin keeps the phase continuous across coplanar triangles.
const ROOF_REPEAT_M = 3.2;
function pitchUV(a, b, c, origin, eaveY) {
  const [p, q, tip] = a[1] === b[1] ? [a,b,c] : b[1] === c[1] ? [b,c,a] : [c,a,b];
  const dx = q[0] - p[0], dz = q[2] - p[2];
  const length = Math.hypot(dx, dz);
  const rise = tip[1] - p[1];
  if (!length || !rise) {
    return [a,b,c].map(v => [(v[0]-origin[0])/ROOF_REPEAT_M, (v[2]-origin[1])/ROOF_REPEAT_M]);
  }
  const run = ((tip[0] - p[0]) * dz - (tip[2] - p[2]) * dx) / length;
  const along = (run * rise < 0 ? -1 : 1) / (length * ROOF_REPEAT_M);
  const uphill = Math.hypot(rise, run) / (Math.abs(rise) * ROOF_REPEAT_M);
  return [a,b,c].map(v => [
    ((v[0] - origin[0]) * dx + (v[2] - origin[1]) * dz) * along,
    (v[1] - eaveY) * uphill,
  ]);
}

function triangulateEarcut(outerRing, holeRings = []) {
  const flat = [];
  const holeIndices = [];
  for (let i = 0; i < outerRing.length; i++) {
    flat.push(outerRing[i][0], outerRing[i][1]);
  }
  for (const h of holeRings) {
    if (!h || h.length < 3) continue;
    holeIndices.push(flat.length / 2);
    for (let i = 0; i < h.length; i++) {
      flat.push(h[i][0], h[i][1]);
    }
  }
  const indices = earcut(flat, holeIndices.length ? holeIndices : undefined, 2);
  const allPts = [];
  for (let i = 0; i < flat.length; i += 2) {
    allPts.push([flat[i], flat[i + 1]]);
  }
  return { indices, allPts };
}

function makeShopSignTexture(title, sub, bgHex, fgHex) {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 128;
  const ctx = cv.getContext('2d');

  ctx.fillStyle = bgHex || '#1e293b';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = fgHex || '#f8fafc';
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 4;
  ctx.strokeRect(7, 7, 498, 114);
  ctx.globalAlpha = 1.0;

  ctx.fillStyle = fgHex || '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let fs = 46;
  ctx.font = `800 ${fs}px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif`;
  while (ctx.measureText(title).width > 466 && fs > 20) {
    fs -= 2;
    ctx.font = `800 ${fs}px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif`;
  }
  ctx.fillText(title, 256, sub ? 48 : 66);

  if (sub) {
    ctx.globalAlpha = 0.88;
    let sfs = 24;
    ctx.font = `600 ${sfs}px -apple-system, BlinkMacSystemFont, sans-serif`;
    while (ctx.measureText(sub).width > 458 && sfs > 14) {
      sfs -= 2;
      ctx.font = `600 ${sfs}px -apple-system, BlinkMacSystemFont, sans-serif`;
    }
    ctx.fillText(sub, 256, 94);
    ctx.globalAlpha = 1.0;
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

class InstancePool {
  constructor() {
    this.transforms = [];
  }

  pushBox(cx, cy, cz, sx, sy, sz, rotY) {
    this.transforms.push(cx, cy, cz, sx, sy, sz, rotY);
  }

  buildMesh(geo, mat, castShadow = false, receiveShadow = true) {
    const count = this.transforms.length / 7;
    if (!count) return null;
    // Group large city pools in spatial cells to skip off-camera geometry.
    if(count>4500) {
      const blocks=new Map();
      for(let i=0;i<this.transforms.length;i+=7) {
        const key=Math.floor(this.transforms[i]/320)*1000+Math.floor(this.transforms[i+2]/320);
        if(!blocks.has(key))blocks.set(key,new InstancePool());
        const a=blocks.get(key).transforms;
        for(let j=0;j<7;j++) a.push(this.transforms[i+j]);
      }
      if(blocks.size>1) {
        const group=new THREE.Group();
        for(const block of blocks.values())group.add(block.buildMesh(geo,mat,castShadow,receiveShadow));
        return group;
      }
    }
    const im = new THREE.InstancedMesh(geo, mat, count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const o = i * 7;
      dummy.position.set(this.transforms[o], this.transforms[o + 1], this.transforms[o + 2]);
      dummy.rotation.set(0, this.transforms[o + 6], 0);
      dummy.scale.set(this.transforms[o + 3], this.transforms[o + 4], this.transforms[o + 5]);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
      if (mat?.isMaterial && mat.userData.glazing) {
        const q=Math.sin(dummy.position.x*36.3+dummy.position.z*91.7+dummy.position.y*5.2)*1000;
        const shade=.55+.45*(q-Math.floor(q));
        im.setColorAt(i,new THREE.Color(shade,shade,shade));
      }
    }
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = castShadow;
    im.receiveShadow = receiveShadow;
    return im;
  }
}

export function buildLoD3Buildings(buildings3d, dem, mats, bldBuilder, colliderGrid, scanFacades = null, photoWalls = null) {
  const root = new THREE.Group();
  const tmpColor = new THREE.Color();
  // v54: tinted sheet of the hand-modelled roofs 2355 and 3667 (same clone as the surveyed roofs below).
  if(mats.roofFlatWhite?.isMaterial&&!mats.rs_roofFlatWhite){mats.rs_roofFlatWhite=mats.roofFlatWhite.clone();mats.rs_roofFlatWhite.vertexColors=true;}

  // Instanced pools for photorealistic multi-variety 3D architecture (10 GPU draw calls city-wide!)
  const trimPool = new InstancePool();
  const framePool = new InstancePool();
  const glassHistPool = new InstancePool();
  const glassHistBPool = new InstancePool();
  const glassModPool = new InstancePool();
  const shopGlassPool = new InstancePool();
  const shopDoorPool = new InstancePool();
  const ironPool = new InstancePool();
  const gatePool = new InstancePool();
  const gateTints=[];
  const gates78=createGates78(InstancePool);
  const gateVariants=Array.from({length:7},()=>new InstancePool());
  const balconyPools={trimWhite:trimPool,winFrameDark:framePool,balconyIron:ironPool};
  for(const key of ['balconyPanel','balconyPanelRed','balconyClay','balconyLeaf'])balconyPools[key]=new InstancePool();
  const shopSignsGroup = new THREE.Group();

  const addDoor = (wx,yStreet,wz,nx,nz,tx,tz,rotY,w,bayH) => {
    const baseY=yStreet+.02, cy=baseY+bayH*.5;
    shopDoorPool.pushBox(wx+nx*.055,cy,wz+nz*.055,w-.06,bayH-.06,.06,rotY);
    const grip=w*.32;
    trimPool.pushBox(wx+tx*grip+nx*.139,baseY+1.06,wz+tz*grip+nz*.139,.034,.49,.055,rotY);
    // Crisp outer 3D storefront perimeter reveal frame
    const fx = wx + nx * 0.08;
    const fz = wz + nz * 0.08;
    const fw = 0.065;
    framePool.pushBox(fx - tx * (w * 0.5 - fw * 0.5), cy, fz - tz * (w * 0.5 - fw * 0.5), fw, bayH, 0.11, rotY);
    framePool.pushBox(fx + tx * (w * 0.5 - fw * 0.5), cy, fz + tz * (w * 0.5 - fw * 0.5), fw, bayH, 0.11, rotY);
    framePool.pushBox(fx, baseY + bayH - fw * 0.5, fz, w, fw, 0.11, rotY);
    framePool.pushBox(fx, baseY + fw * 0.5, fz, w, fw, 0.11, rotY);
    // Stone surround lintel above shopfront bay
    trimPool.pushBox(wx + nx * 0.095, baseY + bayH + 0.07, wz + nz * 0.095, w + 0.18, 0.12, 0.15, rotY);
  };

  const addBalcony3D = (bx, by, bz, nx, nz, tx, tz, rotY, bw = 3.2, depth = 0.88) => {
    const cx = bx + nx * (depth * 0.5 + 0.03);
    const cz = bz + nz * (depth * 0.5 + 0.03);
    // Stone floor slab + 2 supporting consoles (compact drop so shop signs below stay 100% clear)
    trimPool.pushBox(cx, by, cz, bw, 0.15, depth, rotY);
    trimPool.pushBox(bx + nx * (depth * 0.35) - tx * (bw * 0.36), by - 0.13, bz + nz * (depth * 0.35) - tz * (bw * 0.36), 0.16, 0.16, depth * 0.62, rotY);
    trimPool.pushBox(bx + nx * (depth * 0.35) + tx * (bw * 0.36), by - 0.13, bz + nz * (depth * 0.35) + tz * (bw * 0.36), 0.16, 0.16, depth * 0.62, rotY);

    // Wrought-iron railing (top rail + bottom rail + posts)
    const railH = 0.92;
    const frontX = bx + nx * (depth - 0.02);
    const frontZ = bz + nz * (depth - 0.02);
    ironPool.pushBox(frontX, by + railH, frontZ, bw, 0.055, 0.055, rotY);
    ironPool.pushBox(frontX, by + 0.14, frontZ, bw, 0.04, 0.04, rotY);
    // Side handrails
    ironPool.pushBox(cx - tx * (bw * 0.5 - 0.03), by + railH, cz - tz * (bw * 0.5 - 0.03), 0.05, 0.05, depth, rotY);
    ironPool.pushBox(cx + tx * (bw * 0.5 - 0.03), by + railH, cz + tz * (bw * 0.5 - 0.03), 0.05, 0.05, depth, rotY);
    // Balusters
    const nPosts = Math.max(5, Math.round(bw / 0.32));
    for (let k = 0; k <= nPosts; k++) {
      const f = (k / nPosts) - 0.5;
      ironPool.pushBox(frontX + tx * f * (bw - 0.08), by + railH * 0.5 + 0.05, frontZ + tz * f * (bw - 0.08), 0.035, railH - 0.06, 0.035, rotY);
    }
  };

  const addHorizontalBand = (matKey, x0, z0, x1, z1, nx, nz, yBot, yTopBand, depth) => {
    const ox0 = x0 + nx * depth, oz0 = z0 + nz * depth;
    const ox1 = x1 + nx * depth, oz1 = z1 + nz * depth;
    const seg = Math.hypot(x1 - x0, z1 - z0);
    // Front face
    bldBuilder.addQuad(matKey, [ox0, yBot, oz0], [ox1, yBot, oz1], [ox1, yTopBand, oz1], [ox0, yTopBand, oz0], [0, 0], [seg / 3, 0], [seg / 3, 0.25], [0, 0.25], [nx, 0, nz]);
    // Underside (soffit)
    bldBuilder.addQuad(matKey, [x0, yBot, z0], [x1, yBot, z1], [ox1, yBot, oz1], [ox0, yBot, oz0], [0, 0], [seg / 3, 0], [seg / 3, 0.2], [0, 0.2], [0, -1, 0]);
    // Top ledge
    bldBuilder.addQuad(matKey, [x0, yTopBand, z0], [ox0, yTopBand, oz0], [ox1, yTopBand, oz1], [x1, yTopBand, z1], [0, 0], [0.2, 0], [0.2, seg / 3], [0, seg / 3], [0, 1, 0]);
  };

  // Lightweight 2D spatial building grid for fast outward normal clearance checks (eliminates doors & walkways slamming into adjacent walls)
  const bldSpatial = new Map();
  const bldMeta = new Map();
  const B_CELL = 24;
  for (const m of buildings3d) {
    const p = m.p;
    if (!p || p.length < 3 || m.c === 'canopy') continue;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let k = 0; k < p.length; k++) {
      const x = p[k][0], z = p[k][1];
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    const rec = { i: m.i, p, minX, maxX, minZ, maxZ };
    bldMeta.set(m.i, rec);
    const x0c = Math.floor(minX / B_CELL), x1c = Math.floor(maxX / B_CELL);
    const z0c = Math.floor(minZ / B_CELL), z1c = Math.floor(maxZ / B_CELL);
    for (let cx = x0c; cx <= x1c; cx++) {
      for (let cz = z0c; cz <= z1c; cz++) {
        const key = `${cx},${cz}`;
        let arr = bldSpatial.get(key);
        if (!arr) { arr = []; bldSpatial.set(key, arr); }
        arr.push(rec);
      }
    }
  }
  const ptInPoly2D = (px, pz, poly) => {
    let inside = false;
    for (let a = 0, c = poly.length - 1; a < poly.length; c = a++) {
      const xi = poly[a][0], zi = poly[a][1], xj = poly[c][0], zj = poly[c][1];
      if (((zi > pz) !== (zj > pz)) && (px < (xj - xi) * (pz - zi) / (zj - zi) + xi)) inside = !inside;
    }
    return inside;
  };
  const edgeClearance = (selfIdx, mx, mz, nx, nz) => {
    const probes = [0.22, 0.60, 1.05, 1.55, 2.10, 2.65, 3.30, 4.10];
    const cx0 = Math.floor(mx / B_CELL), cz0 = Math.floor(mz / B_CELL);
    const cands = [];
    const seen = new Set();
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const arr = bldSpatial.get(`${cx0 + dx},${cz0 + dz}`);
        if (!arr) continue;
        for (const rec of arr) {
          if (rec.i === selfIdx || seen.has(rec.i)) continue;
          if (mx + 4.5 < rec.minX || mx - 4.5 > rec.maxX || mz + 4.5 < rec.minZ || mz - 4.5 > rec.maxZ) continue;
          seen.add(rec.i);
          cands.push(rec);
        }
      }
    }
    if (!cands.length) return 99;
    for (const d of probes) {
      const qx = mx + nx * d, qz = mz + nz * d;
      for (const rec of cands) {
        if (qx < rec.minX - 0.1 || qx > rec.maxX + 0.1 || qz < rec.minZ - 0.1 || qz > rec.maxZ + 0.1) continue;
        if (ptInPoly2D(qx, qz, rec.p)) return d;
      }
    }
    return 99;
  };
  const EXPLICIT_PORTAL_BLOCKS = new Set([2193, 2467, 4527, 2225, 2192]);

  for (const model of buildings3d) for (const part of model.surveyWings ?? [model]) {
    finish73();
    finishRoof80(edgeClearance);
    mark69(bldBuilder,part.i);
    start73(bldBuilder,part);
    if(renderOpenShell(part,bldBuilder,part.yg+.14,dem,colliderGrid))continue;
    // Parts measured from the air already carry their final plan.
    const source=part.i===2753&&!part.aerial?yardShell63(part):part;
    // Družstevná keeps distinct eaves on a single editable footprint.
    const delta=source.sectionDatum==null?0:model.h-source.sectionDatum;
    const slab=svoboduShell153(svoboduShell72(novomeskehoShell71(rimavaShell(delta?{...source,h:source.h+delta}:source))));
    const shell=shell90(dobsShell88(roznavskaShell83(westShell75(courtyardShell74(approachShell73(slab))))));
    const core=pairShell148(towerWall144(mlynskaShell55(shell4704(workshopShell55(courtShell130(hatvanihoShell45(shell)))))));
    const b=part.aerial?part:sedliackaShell151(novomeskehoShell150(kraskovaShell149(core)));
    const idx = b.i;
    const pts = b.p;
    if (!pts || pts.length < 3) continue;
    startRoof80(bldBuilder,b);
    wallOpenings55(b,dem,b.c==='historic'?glassHistPool:glassModPool,frame69(b.i,b.c==='historic'?trimPool:framePool,trimPool,framePool),b.c==='historic'?trimPool:ironPool,addDoor);
    wallOpenings60(b,dem,b.c==='historic'?glassHistPool:glassModPool,frame69(b.i,b.c==='historic'?trimPool:framePool,trimPool,framePool),b.c==='historic'?trimPool:ironPool,trimPool,gatePool,addDoor);

    if(renderHouses74(b,bldBuilder,dem,colliderGrid))continue;
    if(idx===4050&&renderHouse4050_65(b,bldBuilder,dem,colliderGrid,addDoor,mats))continue;
    if(b.house60&&renderHouse1635(b,bldBuilder,colliderGrid))continue;
    if(b.manor65){renderManor65(b,bldBuilder,dem,colliderGrid);continue;}
    if((idx===5759||idx===5718)&&renderWestDoors86(b,bldBuilder,colliderGrid))continue;
    if(renderGarageEnds86(b,bldBuilder,dem,colliderGrid))continue;
    if(renderMlynska78(b,bldBuilder,dem,colliderGrid))continue;
    if(renderSkolska55(b,bldBuilder,dem,colliderGrid))continue;
    if(b.yard92&&renderYard92(b,bldBuilder,colliderGrid))continue;
    if((idx===4232||idx===4233)&&renderCukrovarska93(b,bldBuilder,colliderGrid))continue;
    if(renderOpenLot56(b,bldBuilder,dem,colliderGrid))continue;
    if(b.pumpShop&&renderPumpShop(b,bldBuilder,colliderGrid))continue;
    if(b.westWorks&&renderWestWorks(b,bldBuilder,colliderGrid))continue;
    if(renderOpenSite102(b,bldBuilder,dem,colliderGrid,mats))continue;
    if(renderKupelnaCourt(b,bldBuilder,dem,colliderGrid))continue;
    if(renderEnclosure54(b,bldBuilder,colliderGrid))continue;
    if(renderPlant56b(b,bldBuilder,colliderGrid))continue;
    if(b.westYard75&&renderWestYard75(b,bldBuilder,b.yg+.14,dem,colliderGrid))continue;
    if(renderYards68(b,bldBuilder,b.yg+.14,dem,colliderGrid))continue;
    if(b.westCourt76&&renderWestCourt76(b,bldBuilder,b.yg+.14,colliderGrid))continue;
    if(renderYardWing66(b,bldBuilder,b.yg+.14,dem,colliderGrid))continue;
    if(renderCemetery69(b,bldBuilder,b.yg+.14,colliderGrid))continue;
    if(b.yard895){renderYard895(b,bldBuilder,colliderGrid);continue;}
    if(b.loadingBay!=null){drawLoadingCanopy(b,bldBuilder,colliderGrid);continue;}
    if(b.rimavaCanopy){drawRimavaCanopy(b,bldBuilder,colliderGrid);continue;}
    if(renderYard64(b,bldBuilder,b.yg+.14,colliderGrid))continue;
    if((idx===3174||idx===5434)&&renderInnerYards67(b,bldBuilder,b.yg+.14,colliderGrid))continue;
    if(renderUtility48(b,bldBuilder,b.yg+.14,colliderGrid))continue;
    if(renderShelter51(b,bldBuilder,dem,colliderGrid))continue;
    if(renderUtility49(b,bldBuilder,dem,colliderGrid))continue;
    if(renderMinorStructure(b,bldBuilder,b.yg+.14,colliderGrid))continue;
    if(renderAmfiGate70(b,bldBuilder,b.yg+.14,dem,colliderGrid))continue;
    if(b.amphitheatre && renderAmphitheatre(b,bldBuilder,b.yg+.14,colliderGrid))continue;
    // 1. Open architectural canopies (Autobusová stanica, gas stations)
    if (b.c === 'canopy') {
      if (renderShellCanopy161(b,bldBuilder,dem,mats,colliderGrid)) continue;
      if (renderCoveredLink47(b,bldBuilder,dem,colliderGrid)) continue;
      if (renderMarketBay59(b,bldBuilder,colliderGrid)) continue;
      if (renderPlatforms58(b,bldBuilder,dem,colliderGrid)) continue;
      if (renderStation(b,bldBuilder,dem,colliderGrid)) continue;
      const yDeck = b.y0 + (b.h || 4.3);
      const deckThick = 0.42;
      let cx = 0, cz = 0;
      for (const p of pts) { cx += p[0]; cz += p[1]; }
      cx /= pts.length; cz /= pts.length;

      for (let i = 0; i < pts.length; i++) {
        const [x0, z0] = pts[i];
        const [x1, z1] = pts[(i + 1) % pts.length];
        const seg = Math.hypot(x1 - x0, z1 - z0);
        if (seg < 0.2) continue;
        const outN = [-(z1 - z0) / seg, 0, (x1 - x0) / seg];
        bldBuilder.addQuad('anthraciteMetal', [x0, yDeck - deckThick, z0], [x1, yDeck - deckThick, z1], [x1, yDeck, z1], [x0, yDeck, z0], [0, 0], [seg / 4, 0], [seg / 4, 0.2], [0, 0.2], outN);
      }
      const { indices, allPts } = triangulateEarcut(pts);
      for (let t = 0; t < indices.length; t += 3) {
        const a = allPts[indices[t]], bb = allPts[indices[t + 1]], c = allPts[indices[t + 2]];
        bldBuilder.addTri('roofFlatWhite', [a[0], yDeck, a[1]], [bb[0], yDeck, bb[1]], [c[0], yDeck, c[1]], [a[0] / 5, a[1] / 5], [bb[0] / 5, bb[1] / 5], [c[0] / 5, c[1] / 5], [0, 1, 0]);
        bldBuilder.addTri('roofSoffit', [a[0], yDeck - deckThick, a[1]], [c[0], yDeck - deckThick, c[1]], [bb[0], yDeck - deckThick, bb[1]], [0, 0], [1, 0], [1, 1], [0, -1, 0]);
      }
      colliderGrid.addCeiling?.(pts,yDeck-deckThick);
      if(driveBaySupports(b,bldBuilder,colliderGrid,yDeck-deckThick))continue;
      const colStep = Math.max(1, Math.floor(pts.length / 6));
      for (let i = 0; i < pts.length; i += colStep) {
        const px = pts[i][0] * 0.86 + cx * 0.14;
        const pz = pts[i][1] * 0.86 + cz * 0.14;
        const py0 = dem.heightAt(px, pz) - 0.3;
        const r = 0.22;
        const cPts = [[px - r, pz - r], [px + r, pz - r], [px + r, pz + r], [px - r, pz + r]];
        colliderGrid.addPolygon(cPts);
        for (let k = 0; k < 4; k++) {
          const [ax, az] = cPts[k], [bx, bz] = cPts[(k + 1) % 4];
          bldBuilder.addQuad('anthraciteMetal', [ax, py0, az], [bx, py0, bz], [bx, yDeck - deckThick, bz], [ax, yDeck - deckThick, az], [0, 0], [1, 0], [1, 1], [0, 1], [0, 0, 1]);
        }
      }
      continue;
    }

    if(idx===2780&&workshop2780(b,bldBuilder,colliderGrid))continue;
    if(idx===2792&&service2792(b,bldBuilder,colliderGrid))continue;
    if(idx===5069&&renderStation67(b,bldBuilder,dem,mats,colliderGrid,renderPremises51,renderCentreFace56))continue;
    if(idx===2601&&renderLink62(b,bldBuilder,dem,colliderGrid))continue;
    if(b.rimavaWorks116&&renderRimavaWorks116(b,bldBuilder,colliderGrid))continue;
    if(b.mlynska2104&&renderMlynska2104(b,bldBuilder,colliderGrid))continue;
    if(idx===3195&&renderMlynska3195(b,bldBuilder,colliderGrid))continue;
    if(b.plavaren90 && renderPlavaren90(b,bldBuilder,b.yg+.14,dem,colliderGrid,triangulateEarcut))continue;
    if(b.glassPavilion90 && renderGlassPavilion90(b,bldBuilder,b.yg+.14,dem,colliderGrid,triangulateEarcut))continue;
    if(b.civicFix90 && renderCivicFix90(b,bldBuilder,b.yg+.14,dem,colliderGrid,triangulateEarcut,mats))continue;
    if(b.povstania605 && renderPovstania605(b,bldBuilder,b.yg+.14,dem,colliderGrid))continue;
    if(b.mikszatha4573 && renderMikszatha4573(b,bldBuilder,b.yg+.14,dem,colliderGrid))continue;
    if(b.hviezdoslavova1A && renderHviezdoslavova1A(b,bldBuilder,b.yg+.14,dem,colliderGrid,triangulateEarcut))continue;
    if(b.svatoplukovaOffice && renderSvatoplukovaOffice(b,bldBuilder,b.yg+.14,dem,colliderGrid,triangulateEarcut))continue;
    if(b.pavilion48){renderPavilion48(b,bldBuilder,dem,colliderGrid);continue;}
    if(b.services49&&renderServices49(b,bldBuilder,dem,colliderGrid))continue;
    if(b.campus47&&renderCampus47(b,bldBuilder,dem,colliderGrid))continue;
    const portal=idx===4529 ? addPassage(b,bldBuilder,colliderGrid)
      : idx===2774 ? civicPassage56(b,bldBuilder,colliderGrid) : null;
    const deck722=idx===3322&&trade722(b,colliderGrid);
    const driveThru90 = (idx===4235 || idx===4227 || idx===3106);
    if (driveThru90) colliderGrid.addCeiling?.(pts, (b.y0 ?? (b.yg + 0.14)) + Math.max(2.6, (b.h || 4.0) - 0.5));
    if(!driveThru90&&!deck722&&!portal&&!(idx===2629&&has878(b)&&collision878(b,colliderGrid))&&!(idx===2758&&courtCollision2758(b,colliderGrid))&&
       !lockerCollider63(b,colliderGrid)&&!retailCollider47(b,colliderGrid)&&!(idx===1906&&porchCollider92(b,colliderGrid)))colliderGrid.addPolygon(idx===3160 ? mlynskaRing3160(b) : idx===2021 ? skolskaRing2021(b) : idx===2790 ? workshopRing2790(b) : idx===2789 ? yardRing2789(b) : b.tomasova122 ? ground122(b)??pts : b.okruzna123 ? ground123(b)??pts : b.krala124 ? ground124(b)??pts : b.trzna125 ? ground125(b)??pts : b.gorkeho127 ? ground127(b)??pts : b.zahradnicka128 ? ground128(b)??pts : b.krajna129 ? ground129(b)??pts : b.nova130 ? ground130(b)??pts : b.mladeze131 ? ground131(b)??pts : b.putru132 ? ground132(b)??pts : b.tolsteho133 ? ground133(b)??pts : b.tolsteho134 ? ground134(b)??pts : b.tomasovska135 ? ground135(b)??pts : b.pivovarska136 ? ground136(b)??pts : b.ends144?.foot??pts);
    if(idx===2771&&renderKupelna84(b,bldBuilder,colliderGrid))continue;
    if(idx===1874 && renderTower1874(b,bldBuilder))continue;
    if(b.sobotkaManor){renderSobotkaManor(b,bldBuilder,dem);continue;}
    if(b.sobotkaUtility){renderSobotkaUtilities(b,bldBuilder,dem);continue;}
    if(b.daxnera){renderDaxnera(b,bldBuilder);continue;}
    if(idx===2799 && renderMill64(b,bldBuilder,renderCentreFace56,colliderGrid))continue;
    if(idx===2570 && renderBartok64(b,bldBuilder,dem,renderCentreFace56,colliderGrid))continue;
    if(b.bartokProfile && renderBartok(b,bldBuilder,dem)) continue;
    if(b.centreMall && renderCentreMall(b,bldBuilder,dem,colliderGrid))continue;
    if(b.countyHouse46 && renderCountyHouse46(b,bldBuilder,dem)) continue;
    if(b.tompu47 && renderTompu47(b,bldBuilder,dem)) continue;
    const cat=b.c;
    const retailEntry=['retail','commercial','historic','supermarket','industrial'].includes(cat) && pts.some((_,i)=>retailDoor(b,i)!=null);
    const block=cat==='cinziak'||cat==='tower';
    const info=block?blockInfo(b):null;
    const closed=i=>block && (info.edges[i]?.blind || info.edges[i]?.ref?.windows?.length===0);
    const entry = idx===5138 ? 0 : b.garageEntry ?? b.houseEntry ?? wallDetails.entrances[idx];
    let roofKey = mats[b.r] ? b.r : 'roofTerra';
    const finish = b.hallFinish53 ?? b.roofFinish44;
    let roofRgb = b.photoRoof ?? (finish?.key===b.r ? finish.rgb : roofTint(b.partOf?{...b,i:b.partOf}:b));
    const read80=covering80(b,roofKey,roofRgb);
    if(read80&&mats[read80.key]){roofKey=read80.key;roofRgb=read80.rgb;}
    if(idx===2605&&mats.roofTerra){
      const adjusted=mladezeTiles89(b,roofRgb);
      if(adjusted){roofKey='roofTerra';roofRgb=adjusted;}
    }
    // Keep landmarks and unsurveyed roofs on their original material.
    // The Blender exporter uses plain material keys and reads the same
    // measurements directly from rs-roof-survey.json by object ID.
    if (roofRgb && mats[roofKey]?.isMaterial) {
      const surveyKey = 'rs_' + roofKey;
      if (!mats[surveyKey]) {
        mats[surveyKey] = mats[roofKey].clone();
        mats[surveyKey].vertexColors = true;
        matt80(mats[surveyKey]);
      }
      roofKey = surveyKey;
    }
    const gutter80=trim80(b,roofKey);
    const gutterPool=gutterPool80(bldBuilder,gutter80);
    const flags = b.f || [];
    const holes = b.ho || [];

    // Street-anchored vertical metrics (NEVER floats 1m+ above sidewalks on sloped squares!)
    const yBase = b.y0 - 2.5;
    const yStreet = b.yg + 0.14;
    const plinthH = cat === 'garage' ? 0.18 : (cat === 'historic' ? 0.42 : 0.36);
    const yPlinth = yStreet + plinthH;
    const yTop = yStreet + b.h;
    if(b.tormas5273&&renderTormas5273(b,bldBuilder,dem,colliderGrid))continue;
    if(idx===3160&&renderMlynska3160(b,bldBuilder,yStreet,roofKey,roofRgb))continue;
    if(idx===2021&&renderSkolska2021(b,bldBuilder,yStreet,roofKey,roofRgb))continue;
    if(idx===2781&&renderSkolska2781(b,bldBuilder,yStreet,roofKey,roofRgb))continue;
    if(idx===2784&&renderSkolska2784(b,bldBuilder,yStreet,roofKey,roofRgb))continue;
    if(idx===2790&&renderWorkshop2790(b,bldBuilder,yStreet,roofKey))continue;
    if(idx===2789&&renderYard2789(b,bldBuilder,yStreet,roofKey))continue;
    if(idx===3131&&renderSfos3131(b,bldBuilder,yStreet,dem,roofKey))continue;
    if(b.narcisovaSolar&&renderNarcisovaSolar(b,bldBuilder,dem))continue;
    if(b.narcisovaWorks&&renderNarcisovaWorks(b,bldBuilder,yStreet,dem))continue;
    if(b.narcisova&&renderNarcisova(b,bldBuilder,yStreet))continue;
    if(idx===3130&&renderHall3130(b,bldBuilder,yStreet,roofKey))continue;
    if(idx===2775&&renderTrzna2775(b,bldBuilder,yStreet,colliderGrid,roofKey))continue;
    if(b.roofPair116&&renderRoofPairs116(b,bldBuilder,yStreet,roofKey,roofRgb))continue;
    if(b.pivovarska136&&renderPivovarska136(b,bldBuilder,yStreet,roofKey,roofRgb,colliderGrid))continue;
    if(b.tomasovska135&&renderTomasovska135(b,bldBuilder,yStreet,roofKey,roofRgb,colliderGrid))continue;
    if(b.tolsteho134&&renderTolsteho134(b,bldBuilder,yStreet,roofKey,roofRgb,colliderGrid))continue;
    if(b.tolsteho133&&renderTolsteho133(b,bldBuilder,yStreet,roofKey,roofRgb))continue;
    if(b.putru132&&renderPutru132(b,bldBuilder,yStreet,roofKey,roofRgb))continue;
    if(b.mladeze131&&renderMladeze131(b,bldBuilder,yStreet,roofKey,roofRgb))continue;
    if(b.nova130&&renderNova130(b,bldBuilder,yStreet,roofKey,roofRgb))continue;
    if(b.krajna129&&renderKrajna129(b,bldBuilder,yStreet,roofKey,roofRgb,colliderGrid))continue;
    if(b.zahradnicka128&&renderZahradnicka128(b,bldBuilder,yStreet,roofKey,roofRgb))continue;
    if(b.gorkeho127&&renderGorkeho127(b,bldBuilder,yStreet,roofKey,roofRgb,colliderGrid))continue;
    if(b.trzna125&&renderTrzna125(b,bldBuilder,yStreet,roofKey,roofRgb))continue;
    if(b.krala124&&renderKrala124(b,bldBuilder,yStreet,roofKey,roofRgb))continue;
    if(b.okruzna123&&renderOkruzna123(b,bldBuilder,yStreet,dem,roofKey,roofRgb))continue;
    if(b.tomasova122&&renderTomasova122(b,bldBuilder,yStreet,roofKey,roofRgb))continue;
    if(idx===2723&&renderTrzna117(b,bldBuilder,yStreet,dem,colliderGrid,roofKey,roofRgb))continue;
    if(idx===1038&&sedliacka97(b,bldBuilder,yStreet,roofKey,roofRgb))continue;
    if(idx===1127&&barrel94(b,bldBuilder,yStreet,roofKey))continue;
    renderHouseAerials61(b,bldBuilder,yTop);
    if(idx===1484||idx===4831)flues87(b,bldBuilder,yTop);
    if(idx===2772)cornerCaps83(b,bldBuilder,yTop,roofKey,roofRgb);
    if(idx===5002)kubanyhoStacks81(b,bldBuilder,yTop);
    if(idx>=5078&&idx<=5114)markusaStacks79(b,bldBuilder,yTop);
    if(idx===30)roofStacks77(b,bldBuilder,yTop);
    if(idx===5016)mikszathaMast76(b,bldBuilder,yTop);
    if(idx===5077)markusaArray75(b,bldBuilder,yTop);
    if(idx===4332)markusaMast74(b,bldBuilder,yTop);
    if(idx===2912||idx===3922||idx===5098||idx===5589)roofDetails73(b,bldBuilder,yTop);
    renderMeasuredStacks63(b,bldBuilder,yTop);
    if(idx===1059)sedliackaRoof105(b,bldBuilder);
    if(idx===2147||idx===2770)centralStacks101(b,bldBuilder,yTop);
    if(idx===2770)dukel2770(b,bldBuilder,yStreet,colliderGrid);
    if(idx===2806||idx===2990)skolskaStacks98(b,bldBuilder,yTop,buildings3d);
    if(idx===4929||idx===4936)zeleznicnaRoof97(b,bldBuilder,yTop);
    if(idx===4933)zeleznicnaStacks93(b,bldBuilder,yTop);
    if(idx===1906&&renderOkruzna92(b,bldBuilder,yTop,roofKey,roofRgb))continue;
    if(idx===2901||idx===5331)stacks91(b,bldBuilder,yTop);
    if(idx===2876)dukelMast91(b,bldBuilder,yStreet);
    if((idx===610||idx===909||idx===1795)&&renderCampusRoof(b,bldBuilder,yStreet,roofKey,roofRgb,dem,colliderGrid))continue;
    if(b.surveyedComplex && renderPurpleHouse(b,bldBuilder))continue;
    if(b.shopParts){renderRybarskaShop(b,bldBuilder,dem,colliderGrid);continue;}
    if(b.dostojevskehoYard){drawDostojevskehoYard(b,bldBuilder);continue;}
    if(b.chapel){drawChapel(b,bldBuilder,colliderGrid);continue;}
    if(b.halls2730){drawHalls2730(b,bldBuilder);continue;}
    if(b.outerHall){drawOuterHall(b,bldBuilder);continue;}
    if(b.restaurant || b.westHall){buildWestRestaurant(b,bldBuilder,dem);continue;}
    if (idx===2972) {
      buildHouse2972(b,bldBuilder,roofKey,roofRgb);
      continue;
    }
    if(renderHostinskeho65(b,bldBuilder,yStreet,roofKey,roofRgb,dem,mats,colliderGrid))continue;
    if(renderKupelna64(b,bldBuilder,yStreet,roofKey,roofRgb,colliderGrid))continue;
    if(renderInstitute71(b,bldBuilder,yStreet))continue;
    if(b.nova74&&renderNova74(b,bldBuilder,yStreet,roofKey,roofRgb,colliderGrid))continue;
    if(renderService64(b,bldBuilder,yStreet,roofKey,roofRgb))continue;
    if(renderMarkusa58(b,yStreet,bldBuilder,dem,roofKey,roofRgb))continue;
    if(renderDostojevskeho60(b,bldBuilder,yStreet,roofKey,roofRgb))continue;
    if(idx===2105&&renderHurbanova2629(b,bldBuilder,yStreet,roofKey,roofRgb))continue;
    if(renderHurbanova60(b,bldBuilder,yStreet,roofKey,roofRgb,dem))continue;
    if(renderNorthCourts62(b,bldBuilder,yStreet,roofKey,roofRgb))continue;
    if(idx===2795&&renderOffice2795(b,bldBuilder,yStreet,mats))continue;
    if(idx===2800&&renderWorkshop2800(b,bldBuilder,yStreet,roofKey,roofRgb,colliderGrid))continue;
    if(idx===2801&&renderUtility2801(b,bldBuilder,yStreet,roofKey,roofRgb,colliderGrid))continue;
    if(b.court90&&renderCourt90(b,bldBuilder,yStreet,dem,roofKey,roofRgb,colliderGrid))continue;
    if(renderCukrovarska59(b,bldBuilder,yStreet,roofKey,roofRgb))continue;
    const sectionWalls=b.sectionEave || b.roofMesh53 ? [] : null;
    const measuredTones=(b.partOf?model.p:pts).map((_,edge)=>measuredPaint(b.partOf??idx,edge)).filter(Boolean);
    const median = [1,3,5].map(off=>measuredTones.map(c=>c.slice(off,off+2)).sort()[Math.floor(measuredTones.length/2)]);
    const wallRgb=tmpColor.set(measuredTones.length ? '#'+median.join('') : b.x||'#eae2d2').toArray();
    photoPaint53(idx,b,wallRgb);
    plain73(yTop,wallRgb,tmpColor.set(b.x||'#eae2d2').toArray());
    paint74(idx)?.forEach((v,k)=>{wallRgb[k]=v;});
    const uvM = cat === 'cinziak' ? 14.0 : (cat === 'tower' ? 15.0 : (cat === 'garage' ? 4.2 : 10.5));

    // Find primary street facade edge (prefer Hlavné námestie plaza-facing front walls, then OSM street flags,
    // and verified nearest-car-road-facing edges from doorEdges90 — strictly requiring neighbor clearance >= 2.6 m!)
    let primaryStreetEdge = -1;
    let bestStreetScore = -1;
    const roadDoorEdge = doorEdges90[String(idx)];
    const minEdgeSeg = cat === 'garage' ? 2.15 : (cat === 'house' ? 2.6 : 3.5);
    const edgeClear = new Float32Array(pts.length);
    for (let i = 0; i < pts.length; i++) {
      const [x0, z0] = pts[i];
      const [x1, z1] = pts[(i + 1) % pts.length];
      const seg = Math.hypot(x1 - x0, z1 - z0);
      if (seg < 0.05) { edgeClear[i] = 0; continue; }
      edgeClear[i] = edgeClearance(b.partOf??idx, (x0 + x1) * 0.5, (z0 + z1) * 0.5, -(z1 - z0) / seg, (x1 - x0) / seg);
    }
    for (let pass = 0; pass < 2 && primaryStreetEdge === -1; pass++) {
      const minClear = pass === 0 ? 2.6 : 0.8;
      for (let i = 0; i < pts.length; i++) {
        const fl = flags[i] || 0;
        if ((fl & 1) !== 0 || closed(i) || portal?.limits(i)) continue;
        if (cat === 'house' && houseEntry(b, i) === null) continue;
        if (edgeClear[i] < minClear) continue;
        const [x0, z0] = pts[i];
        const [x1, z1] = pts[(i + 1) % pts.length];
        const dx = x1 - x0, dz = z1 - z0;
        const seg = Math.hypot(dx, dz);
        if (seg < minEdgeSeg) continue;
        const isSt = (fl & 2) !== 0;
        const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
        const nxE = -dz / seg, nzE = dx / seg;
        const toSqX = -327 - mx, toSqZ = -86 - mz;
        const dSq = Math.hypot(toSqX, toSqZ);
        const sqDot = dSq > 1e-4 ? (nxE * toSqX + nzE * toSqZ) / dSq : 0;
        const plazaBonus = (dSq < 118 && sqDot > 0.45) ? (220 + sqDot * 80 - dSq * 0.5) : 0;
        const roadBonus = (roadDoorEdge === i) ? 120 : 0;
        const clearBonus = edgeClear[i] >= 3.2 ? 12 : 0;
        const segBonus = Math.min(seg, 6.0);
        const score = plazaBonus + (isSt ? 100 : 0) + roadBonus + clearBonus + segBonus;
        if (score > bestStreetScore) {
          bestStreetScore = score;
          primaryStreetEdge = i;
        }
      }
    }

    const entrance=block && !b.rimavaFlights && !EXPLICIT_PORTAL_BLOCKS.has(idx) ? blockEntrance(b,entry??primaryStreetEdge,
      (x,z)=>dem.surfaceAt(x,z)-yStreet,portal) : null;

    const entries=entrance?.positions?.map((d,j)=>({...d,stairs:entrance.stairs[j]}))??(entrance?[entrance]:[]);
    if(block&&b.series?.approach147)rear147(b,bldBuilder,yStreet,colliderGrid);
    if(block) renderCityBlockEntries90(b,info,entries,bldBuilder,dem,colliderGrid);
    if(b.c==='historic')wallInfill(b,dem,idx%2?glassHistBPool:glassHistPool,trimPool,trimPool,true);
    else wallInfill(b,dem,infillGlass53(b,['commercial','retail','office','modern_office','civic','industrial','hall'].includes(b.c)?shopGlassPool:glassModPool,glassModPool),frame69(b.i,framePool,trimPool,framePool),ironPool);
    if(block)renderEntryPorch53(b,bldBuilder,dem,colliderGrid,addDoor);
    if(b.court130)renderCourt130(b,bldBuilder,yStreet,dem,colliderGrid,addDoor,trimPool,glassModPool,ironPool);

    // 3. Emit Walls, Street-Anchored Plinths, 3D Cornices, 3D Windows, Shopfronts & Balconies
    let uAcc = 0;
    for (let i = 0; i < pts.length; i++) {
      if(b.office4516)break;
      if(b.court130&&i>=b.court130.first&&i<b.court130.stop)continue;
      if(b.squareRoof?.customWalls?.includes(i))continue;
      const [x0, z0] = pts[i];
      const [x1, z1] = pts[(i + 1) % pts.length];
      const dx = x1 - x0, dz = z1 - z0;
      const seg = Math.hypot(dx, dz);
      if (seg < 0.02) continue;

      const nx = -dz / seg;
      const nz = dx / seg;
      const tx = dx / seg;
      const tz = dz / seg;
      const outN = [nx, 0, nz];
      const fl = flags[i] || 0;
      const isParty = (fl & 1) !== 0;
      const isStreet = (fl & 2) !== 0;
      const u0 = uAcc / uvM;
      uAcc += seg;
      // v79: walls of halls and blocks read from the street views.
      const kit79={glass:glassModPool,dark:framePool,builder:bldBuilder,yBase,yStreet,dem,sectionWalls,street:isStreet,party:isParty,clear:edgeClear[i],
        details:q=>details76(b,i,{builder:bldBuilder,yStreet,parts:null,glass:glassModPool,shop:shopGlassPool,idx,dark:framePool,trim:trimPool,iron:ironPool,addDoor,...q})};
      if(!isParty&&loggia85(b,i,{builder:bldBuilder,yStreet,dem,glass:glassModPool,trim:trimPool,dark:framePool,iron:ironPool,addDoor}))continue;
      if(face79(b,i,kit79)){boards47(b,i,bldBuilder,yStreet,mats);continue;}
      if(renderFace74(b,i,bldBuilder,yStreet,dem))continue;
      if(b.gym60&&renderGymnasium60(b,i,bldBuilder,yStreet,dem,colliderGrid))continue;
      if(idx===2058&&yardFace2058(b,i,bldBuilder,yStreet))continue;
      if(idx===4733&&renderOsvetaWall62(b,i,bldBuilder,yStreet,dem,mats))continue;
      if(idx===2605&&mladezeWall89(b,i,bldBuilder,yStreet))continue;
      if(idx===2602&&lowWing59(b,i,bldBuilder,yStreet,dem,addDoor))continue;
      if(renderCourtGate59(b,i,bldBuilder,yStreet,dem))continue;
      if(renderAnnexHallFace59(b,i,bldBuilder,yStreet))continue;
      if(renderMarkusaFace58(b,i,bldBuilder,yStreet,dem))continue;
      if((idx===1690||idx===1694||idx===6575)&&okruznaWall121(b,i,bldBuilder,yStreet,sectionWalls))continue;
      if(idx===4272&&renderBuFront60(b,i,bldBuilder,yStreet,sectionWalls,colliderGrid))continue;
      if(renderStreetFace55(b,i,bldBuilder,yStreet,sectionWalls))continue;
      if(renderCentreWall55(b,i,bldBuilder,yStreet)) continue;
      if(!isParty && renderCentreFace56(b,i,bldBuilder,yStreet,dem,colliderGrid)) continue;
      if(idx===2827&&gymnasiumEdge58(b,i))continue;
      if(!isParty && renderCentreFace58(b,i,bldBuilder,yStreet,dem)) continue;
      if(renderPublicAnnex46(b,i,bldBuilder,yStreet,dem)) continue;
      if(idx===5138 && renderCivicEnd56(b,i,bldBuilder,yStreet,dem,colliderGrid)) continue;
      if(idx===6258&&side4450(b,i,bldBuilder))continue;
      if(idx===6130&&sobotka4852(b,i,bldBuilder,dem,colliderGrid))continue;
      if(idx===6082 && depotWall(b,i,bldBuilder,dem,colliderGrid)) continue;
      if((b.rf?.office42 || idx===4313) && renderCityFront42(b,i,bldBuilder,yStreet,dem,colliderGrid)) continue;
      if(b.west && renderSobotkaOffice(b,i,bldBuilder,dem)) continue;

      if (b.centreRoof49 && renderCentreWall49(b,i,bldBuilder,yStreet,dem)) continue;
      if (b.centreRoof48 && renderCentreWall48(b,i,bldBuilder,yStreet,dem,colliderGrid)) continue;
      if (b.bartok46 && renderBartok46Face(b,i,bldBuilder,yStreet,dem)) continue;
      if((idx===2901||idx===5331)&&houseFront91(b,i,bldBuilder,yStreet,sectionWalls))continue;
      if(idx===2937&&fucikova67(b,i,bldBuilder,yStreet,sectionWalls))continue;
      if(idx===2147&&mlynska2147(b,i,bldBuilder,yStreet,sectionWalls))continue;
      if((idx===2946||idx===2920)&&fucikova108(b,i,bldBuilder,yStreet,sectionWalls))continue;
      const plan=idx===2924 ? tompovaElevation(i) : tomasikovaFacade(b,i) ?? elevations[idx+'_'+i] ?? historicElevation(b,i) ?? centreElevation(b,i) ?? courtFacade59(b,i) ?? bartokCounter62(b,i);
      if(plan){
        const terrain=u=>dem.surfaceAt(x0+tx*u,z0+tz*u)-yStreet;
        buildElevation(bldBuilder,plan,idx,[x0,z0],[tx,tz],outN,seg,yStreet,b.h,terrain);
        if(idx===2924)tompovaShutters(b,i,bldBuilder,yStreet,plan);
        if(b.tomasikova)renderTomasikovaTrim(b,i,bldBuilder,yStreet);
        renderCentreTrim(b,i,bldBuilder,yStreet);
        if(idx===2385&&i===3)hotel59Link(b,bldBuilder,yStreet,colliderGrid);
        if(idx===2020&&i===0)squarePortal80(b,bldBuilder,yStreet,dem,colliderGrid);
        renderSquareDetails59(b,i,bldBuilder,yStreet,plan,mats);
        renderSquareDetails61(b,i,bldBuilder,yStreet,plan);
        renderHeritage62(b,i,bldBuilder,yStreet,plan);
        renderBartokDetail62(b,i,bldBuilder,yStreet,plan,terrain,mats,colliderGrid);
        continue;
      }

      // Preserve the independently surveyed, segmented storefront at Billa.
      // All other camera and LiDAR images are measurements in the editor.
      const panel = idx===2795 && scanFacades?.facades?.[idx+'_'+i];
      if (panel?.[0]==='photo_2795_3' && mats.scanAtlas_photo_2795_3) {
        const [,a,c,d,e]=panel;
        bldBuilder.addQuad(plinthKey80(idx),[x0,yBase,z0],[x1,yBase,z1],[x1,yStreet,z1],[x0,yStreet,z0],
          [0,0],[1,0],[1,1],[0,1],outN);
        bldBuilder.addQuad('scanAtlas_photo_2795_3',[x0,yStreet,z0],[x1,yStreet,z1],[x1,yTop,z1],[x0,yTop,z0],
          [a,c],[d,c],[d,e],[a,e],outN);
        continue;
      }

      // The survey picture of this very wall replaces its drawn openings.
      const photo=!isParty&&!b.roof78&&!b.row78&&!portal?.limits(i)&&photoWalls?.find(idx,x0,z0,seg,b.h);
      if(photo){
        bldBuilder.addQuad(plinthKey80(idx),[x0,yBase,z0],[x1,yBase,z1],[x1,yStreet,z1],[x0,yStreet,z0],
          [0,0],[1,0],[1,1],[0,1],outN);
        const [mat,a,c,d,e]=photo;
        bldBuilder.addQuad(mat,[x0,yStreet,z0],[x1,yStreet,z1],[x1,yTop,z1],[x0,yTop,z0],[a,c],[d,c],[d,e],[a,e],outN);
        if(sectionWalls)sectionWalls[i]={tint:wallRgb,street:isStreet,exposed:true};
        continue;
      }
      const key=b.partOf?b.partOf+'_'+b.edgeFull[i]:idx+'_'+i;
      const atlas=scanFacades?.facades?.[key];
      if(renderCentreFace57(b,i,bldBuilder,yStreet,dem,mats)) continue;
      if ((idx===3086||idx===3127)&&!isParty&&dobsinskeho119(b,i,bldBuilder,yStreet,sectionWalls))continue;
      if (!isParty && renderZeleznicna65(b,i,bldBuilder,yStreet,dem,sectionWalls)) continue;
      if (!isParty && renderStreetShops47(b,i,bldBuilder,yStreet,dem)) continue;
      if (!isParty && renderServices48(b,i,bldBuilder,yStreet,dem,colliderGrid)) continue;
      if(idx===4104&&drawLoadingWall(b,i,bldBuilder,yStreet,mats,scanFacades))continue;
      if (!isParty && renderPlantFace58b(b,i,bldBuilder,yStreet,dem,colliderGrid)) continue;
      if (!isParty && renderPlantFace59(b,i,bldBuilder,yStreet,dem)) continue;
      if (!isParty && renderPlantFace60(b,i,bldBuilder,yStreet,dem)) continue;
      if (!isParty && renderPlantFace61(b,i,bldBuilder,yStreet,dem)) continue;
      if (!isParty && renderPlantFace62(b,i,bldBuilder,yStreet,dem,mats)) continue;
      if (!isParty && renderPlantFace62b(b,i,bldBuilder,yStreet,dem,colliderGrid)) continue;
      if (!isParty && renderDelivery63(b,i,bldBuilder,yStreet,dem)) continue;
      if (!isParty && renderYardFace63(b,i,bldBuilder,yStreet,dem,colliderGrid)) continue;
      if (idx===1379 && freshFace80(b,i,bldBuilder,yStreet,mats,colliderGrid)) continue;
      if ((idx===2877||idx===2082)&&courtFace82(b,i,bldBuilder,yStreet,dem,colliderGrid)) continue;
      if ((idx===2772||idx===2841)&&cornerWall83(b,i,bldBuilder,yStreet,sectionWalls)) continue;
      if (idx===2793&&trznaWall85(b,i,bldBuilder,yStreet,sectionWalls,colliderGrid)) continue;
      if (idx===4595&&i===7&&mikszathWing88(b,bldBuilder,yStreet,colliderGrid)) continue;
      if (!isParty && renderCommercialFront160(b,i,bldBuilder,yStreet,dem,mats)) continue;
      if ((!isParty || (idx === 4129 && i === 0)) && renderKosickaIndustrial161(b,i,bldBuilder,yStreet,dem,mats)) continue;
      if ((!isParty || (idx === 4056 && i === 0)) && renderRetail47(b,i,bldBuilder,yStreet,dem,mats)) continue;
      if (!isParty && renderSurvey46(b,i,bldBuilder,yStreet,dem)) continue;
      if (!isParty && renderNorthFace49(b,i,bldBuilder,yStreet,dem)) continue;
      if (renderDepot50(b,i,bldBuilder,yStreet,dem)) continue;
      if (!isParty && idx===2024 && worksFace106(b,i,bldBuilder,yStreet,dem)) continue;
      if (!isParty && renderMlynskaFace55(b,i,bldBuilder,yStreet)) continue;
      if (!isParty && renderWorkshopFace56(b,i,bldBuilder,yStreet)) continue;
      if (!isParty && renderWorksFace56b(b,i,bldBuilder,yStreet)) continue;
      if (!isParty && renderIndustrialFace57(b,i,bldBuilder,yStreet)) continue;
      if (!isParty && renderIndustrialFace58(b,i,bldBuilder,yStreet)) continue;
      if (!isParty && renderIndustrialFace54(b,i,bldBuilder,yStreet,dem)) continue;
      if (!isParty && renderNova63(b,i,bldBuilder,yStreet,colliderGrid)) continue;
      if (!isParty && renderWorkshop53(b,i,bldBuilder,yStreet,dem)) continue;
      if (!isParty && renderWorkshop55(b,i,bldBuilder,yStreet,dem)) continue;
      if (!isParty && renderCentreFace54(b,i,bldBuilder,yStreet,dem,colliderGrid)) continue;
      if (!isParty && renderPremises51(b,i,bldBuilder,yStreet,dem,colliderGrid)) continue;
      if (!isParty && renderYard50(b,i,bldBuilder,yStreet,dem)) continue;
      if (!isParty && renderWorkshop48(b,i,bldBuilder,yStreet,dem)) continue;
      if (!isParty && renderWorkshop47(b,i,bldBuilder,yStreet,dem)) continue;
      if (deck722 && tradeWall722(b,i,bldBuilder,yStreet,dem)) continue;
      if (!isParty && renderCommercial45(b,i,bldBuilder,yStreet,dem,colliderGrid)) continue;
      if (!isParty && renderCivicFace50(b,i,bldBuilder,yStreet,dem,colliderGrid)) continue;
      if (!isParty && renderCivicFace54(b,i,bldBuilder,yStreet,dem,colliderGrid)) continue;
      if (!isParty && renderCivicFace53(b,i,bldBuilder,yStreet,dem,colliderGrid)) continue;
      if (!isParty && renderPublicFace52(b,i,bldBuilder,yStreet,dem)) continue;
      if (!isParty && renderPublicFace51(b,i,bldBuilder,yStreet,dem)) continue;
      if (!isParty && b.serviceWing81 && renderServiceWing81(b,i,bldBuilder,yStreet,dem)) continue;
      if (!isParty && renderSchoolFront(b,i,bldBuilder,yStreet,dem,colliderGrid)) continue;
      if (!isParty && renderKupelna61b(b,i,bldBuilder,yStreet,sectionWalls,colliderGrid)) continue;
      if (!isParty && renderBalconyEnd66(b,i,bldBuilder,yStreet,sectionWalls)) continue;
      if (!isParty && renderHouseFront62(b,i,bldBuilder,yStreet,sectionWalls,colliderGrid,roofKey,roofRgb)) continue;
      if (!isParty && renderHouseFront61(b,i,bldBuilder,yStreet,sectionWalls,mats)) continue;
      if (!isParty && renderHouseFront58(b,i,bldBuilder,yStreet,sectionWalls)) {
        if(idx===2751 && i===10)trznaSign93(b,i,bldBuilder,yStreet,colliderGrid);
        continue;
      }
      const rectified=b.sectionWindows?.[i]?.[3]!=='pano+SRF1' && !isParty && !block && !portal && scanFacades?.surveyViews?.[key] && atlas && mats['scanAtlas_'+atlas[0]];
      const glazing=rectified ? registeredBays(key,seg,b.h) : [];
      if (glazing.length) {
        bldBuilder.addQuad(plinthKey80(idx),[x0,yBase,z0],[x1,yBase,z1],[x1,yStreet,z1],[x0,yStreet,z0],
          [0,0],[1,0],[1,1],[0,1],outN);
        fittedFront(bldBuilder,[x0,z0],[tx,tz],outN,seg,yStreet,b.h,glazing,atlas);
        if(seg>.8){
          addHorizontalBand('trimWhite',x0,z0,x1,z1,nx,nz,yTop-.09,yTop,.12);
        }
        continue;
      }

      if (!isParty && renderHouseFront57(b,i,bldBuilder,yStreet,dem,sectionWalls)) continue;
      if (!isParty && renderWestHomeGates(b,i,bldBuilder,yStreet,dem)) continue;
      if (!isParty && yardFront104(b,i,bldBuilder,yStreet,dem)) continue;
      if (!isParty && renderMeasuredFront(b,i,bldBuilder,yStreet,dem,mats)) continue;
      if (!isParty && b.c==='house' && renderStreetHouse(b,i,bldBuilder,yStreet,dem)) {
        const profile=houseFace69(b,i);
        if(profile)renderFeature69(b,i,bldBuilder,yStreet,[],profile);
        continue;
      }
      if(face79(b,i,kit79,true))continue;
      const onFace=block ? entries.filter(d=>d.edge===i) : [];
      const opening=portal?.limits(i);
      const aperture=opening??onFace[0]?.recess129??stairOpening(entries,i,seg);
      const plinth=idx===2629&&i===15&&has878(b)?plinth878(b,seg):b.court158?.[i]?.plinth??(aperture?[[0,aperture[0]],[aperture[1],seg]]:[[0,seg]]);
      for(const [a,d] of plinth)if(d-a>.001){
        bldBuilder.addQuad(plinthKey80(idx),
          [x0+tx*a,yBase,z0+tz*a],[x0+tx*d,yBase,z0+tz*d],
          [x0+tx*d,yPlinth,z0+tz*d],[x0+tx*a,yPlinth,z0+tz*a],
          [u0+a/uvM,0],[u0+d/uvM,0],[u0+d/uvM,.35],[u0+a/uvM,.35],outN);
      }

      // A narrow return between profiled bays is a pilaster or reveal of
      // the same building. A neighbouring photo sample can darken it badly.
      const tone = b.square && seg<1.6 ? b.square.trim : measuredPaint(b.partOf??idx,b.edgeOf?.[i]??i)||b.sectionPaint?.[i]||wallDetails.colors[(b.partOf??idx)+'_'+(b.edgeOf?.[i]??i)];
      // Paint of a photographed side. A family house has one render all
      // round; on larger ones a side measured on its own keeps its colour
      // when only the side across the corner was photographed.
      const look=photoWalls?.look(idx,nx,nz);
      const tint=wall78(b,i) ?? paint74(idx,i) ?? facadePaint63(b,i) ?? facadePaint53(b,i) ?? retailPaint(b,i) ?? (look&&(look.parallel||!tone||b.c==='house') ? look.tint : tone ? tmpColor.set(tone).toArray() : wallRgb);
      if(b.outline71)(b.wallTint71??=[])[i]=[...tint];
      const street=isStreet || i===primaryStreetEdge;
      if(sectionWalls)sectionWalls[i]={tint,street,exposed:!isParty,clear:edgeClear[i]};
      const groundAt=u=>dem.surfaceAt(x0+tx*u,z0+tz*u)-yStreet;
      const retail=isParty||block ? null : retailLayout(b,i,seg,groundAt);
      const side67=cat==='house'&&!isParty&&!opening&&retail==null ? ground70(b,i,seg,groundAt) ?? houseGround68(b,i,seg,groundAt) ?? houseSide67(b,i,seg,groundAt) : null;
      const face69=cat==='house'&&!isParty&&!opening&&retail==null&&!side67 ? houseFace69(b,i) : null;
      if(side67&&sectionWalls)sectionWalls[i].tint=side67.tint;
      if(face69&&sectionWalls)sectionWalls[i].tint=face69.tint;
      const door=side67||face69?.solid?null:block ? (onFace[0]?.x??null) :
        retail!=null ? retailDoor(b,i) : retailEntry ? null : houseEntry(b,i);
      const entrySpan=onFace[0]?.span??seg;
      const checkedBays=b.west?sobotkaFactoryBays(b,i,seg):b.blueHallBays53?.[i]??(idx===5589?plantBays73(b,i):null);
      const entryClearOk = !Array.isArray(entry) && entry != null && !closed(entry) && (edgeClear[entry] ?? 99) >= 2.2;
      const effEntry = (entryClearOk && !(cat === 'house' && houseEntry(b, entry) === null))
        ? entry : primaryStreetEdge;
      const access=!b.noEntry && !wall76(b,i)?.nod && checkedBays==null && !isParty && !opening && (!closed(i)||onFace[0]?.confirmed) && entrySpan>=(block?1.5:2.4) &&
        (door===undefined ? (Array.isArray(entry) ? entry.includes(i) : effEntry===i) : door!==null);
      // Parts of this wall under a higher roof than the common wall head.
      const measured73=houseLayout(b,i,seg,groundAt)!=null;
      const parts73=checkedBays||retail||side67||face69||opening||!sectionWalls ? null : wallParts73(b,i,seg,measured73,isParty);
      if(parts73)sectionWalls[i].parts73=parts73;
      const skin73=facadeMaterial63(b,i)??facadeMaterial53(b,i)??material69(idx)??'plasterClean';
      let bays=isParty || closed(i) || cat==='garage' ? [] :
        checkedBays ?? retail ?? side67?.windows ?? (face69?.solid ? [] : null) ?? (parts73 ? partBays73(b,parts73,measured73,(m,[l],w,k)=>
          layout(m,i,parts73.length>1?w:seg,u=>groundAt(l+u),street,access && !k && !b.homeDoors?.[i])) :
        layout(layoutModel56(b),i,seg,groundAt,street,access && !b.homeDoors?.[i]));
      bays=handBays56(b,bays);
      bays=bays64(b,i,bays,seg);
      if (b.west && ['house','ancillary','shed'].includes(b.c)) bays=sobotkaBays(b,i,bays);
      if (b.i===6089) bays=westHomeBays(b,i,seg,groundAt,bays);
      if (!isParty && !opening) bays=bays76(b,i,bays,parts73);
      if(access && b.homeDoors?.[i]) bays=bays.filter(q=>b.homeDoors[i].every(u=>
        q.l>u+.74 || q.r<u-.74 || q.b>groundAt(u)+2.36));
      if(onFace.length)bays=bays.filter(q=>q.kind!=='entrance');
      if(opening)bays=bays.filter(q=>q.r<opening[0]-.14 || q.l>opening[1]+.14 || q.b>opening[2]+.16);
      if(block)bays=paintEstateFacades50(bldBuilder,b,info,i,[x0,z0],[tx,tz],outN,yStreet,plinthH,bays,tint,aperture);
      else if(parts73)for(const [l,r,lift] of parts73)perforatedWall(bldBuilder,[x0+tx*l,z0+tz*l],[tx,tz],outN,r-l,yStreet,plinthH,b.h+lift,
        bays.filter(q=>q.l>=l&&q.r<=r).map(q=>({...q,l:q.l-l,r:q.r-l})),tint,skin73,(x,y)=>[(x+l)/4.2,y/4.2]);
      else perforatedWall(bldBuilder,[x0,z0],[tx,tz],outN,seg,yStreet,plinthH,b.h,bays,side67?.tint??face69?.tint??tint,
        skin73,undefined,opening);
      if(!isParty)for(const [s,e,d] of facadeBands63(b,i))if(yStreet+e<yTop)addHorizontalBand('trimWhite',x0,z0,x1,z1,nx,nz,yStreet+s,yStreet+e,d);
      if(retail!=null)retailTrim(bldBuilder,b,i,[x0,z0],[tx,tz],outN,seg,yStreet);
      if (isParty) continue;

      if (cat==='house') renderHouseDetails53(b,i,bldBuilder,yStreet,groundAt,bays,access);
      if (cat==='house') renderHouseDetails54(b,i,bldBuilder,yStreet,bays);
      if (cat==='house') renderWestDetails57(b,i,bldBuilder,yStreet,bays);
      if (cat==='house') renderHouseDetails55(b,i,bldBuilder,yStreet,groundAt,bays,access);
      if (cat==='house') renderHouseDetails56(b,i,bldBuilder,yStreet,groundAt,bays,access);
      if(side67?.pitch70)frontage70(b,i,bldBuilder,yStreet,side67);
      else if(side67?.pitch68)houseTrim68(b,i,bldBuilder,yStreet,side67);
      else if(side67)sideTrim67(b,i,bldBuilder,yStreet,side67);
      if(face69)renderFeature69(b,i,bldBuilder,yStreet,bays,face69);
      if(cat==='house')houseFace66(b,i,bldBuilder,yStreet,bays);
      if (cat==='house') renderCentreDetails55(b,i,bldBuilder,yStreet,bays);
      if (cat === 'garage') {
        garageSide53(b,i,bldBuilder,yStreet);
        plinth78(b,i,bldBuilder,yStreet,dem);
        if(b.janosikova94&&renderJanosikova94(b,i,bldBuilder,dem,gateVariants[6],gateTints))continue;
        // Only the likely access edge gets a gate. Party walls and tight neighbor slots stay clear.
        const effGarageEntry = entryClearOk ? entry : primaryStreetEdge;
        const garageAccess = b.garageEntries?.length ? b.garageEntries.includes(i) : (i === effGarageEntry);
        if (garageAccess && !b.noEntry && seg>=2.15 && b.h>=1.8) {
          const n=b.gateCounts?.[i] ?? Math.max(1,Math.min(16,Math.round(seg/3.45)));
          const defaultWidth=Math.min(3.15,seg/n-.34);
          const angle=Math.atan2(nx,nz);
          for(let j=0;j<n;j++){
            const measured=b.surveyGates?.[i]?.[j];
            const [along,width]=measured?.span??b.photoGateSpans?.[i]?.[j]??[(j+.5)*seg/n,defaultWidth];
            const x=x0+tx*along, z=z0+tz*along;
            // Long garage rows can cross several metres of relief.
            const base=dem.surfaceAt(x+.038*nx,z+.038*nz);
            const height=Math.min(measured?.height??2.42,(gateTop78(b,i)??yTop)-base-.18);
            if (height<1.35) continue;
            const y=base+height*.5;
            if(gates78.push(b,i,x0,z0,tx,tz,along,width,height,base))continue;
            const palette=[0,0,1,2,3,3,4,4,5];
            const rgb=b.west ? measuredGates[idx+'_'+i]?.[j] : measured?.rgb??b.photoGates?.[i]?.[j]??gate69(idx);
            if(rgb)gateTints.push(new THREE.Color().setRGB(rgb[0]/255,rgb[1]/255,rgb[2]/255,THREE.SRGBColorSpace));
            const paint=rgb?6:palette[Math.abs(Math.round(Math.sin(idx*3.911+j*.852)*3164))%palette.length];
            gateVariants[paint].pushBox(x+.038*nx,y,z+.038*nz,width,height,.085,angle);
            for(const sign of [-1,1]) {
              const u=sign*(width*.5+.026);
              ironPool.pushBox(x+.068*nx+tx*u,y,z+.068*nz+tz*u,.064,height,.15,angle);
            }
            ironPool.pushBox(x+.077*nx,base+height+.042,z+.077*nz,width+.16,.084,.18,angle);
            if(garageGate53(b,i,bldBuilder,base,along,width,height,rgb))continue;
            ironPool.pushBox(x+.095*nx,base+height*.39,z+.095*nz,.19,.04,.056,angle);
            for (const sign of [-1,1]) for (const yPin of [.21,.78]){
              const u=sign*width*.483;
              ironPool.pushBox(x+.09*nx+tx*u,base+height*yPin,z+.09*nz+tz*u,.033,.146,.039,angle);
            }
          }
        }
        continue;
      }

      const rotY=Math.atan2(nx,nz);
      const old=cat==='historic', house=cat==='house', apartment=cat==='tower'||cat==='cinziak';
      const groundH=Math.min(3.55,b.h*.94);
      const workshop=retail==null && (cat==='industrial'||cat==='hall');
      const shop=isShop(b,street,i);
      const box = (pool, u, y, d, w, h, depth) =>
        pool.pushBox(x0+tx*u+nx*d,yStreet+y,z0+tz*u+nz*d,w,h,depth,rotY);
      if(seg>.7 && !sectionWalls && !side67?.pitch68) {
        // Roof edge, downpipe and drip ledge. Limit trim to exposed edges.
        trim73(i,()=>{
          if(old)box(trimPool,seg/2,b.h-.055,.056,seg,.11,.13);
          else box80(bldBuilder,[x0,z0],[tx,tz],outN,yStreet,seg/2,b.h-.055,.056,seg,.11,.13,gutter80);
          if(old) box(trimPool,seg/2,b.h-.18,.088,seg,.15,.19);
        });
        if((house || old) && seg>=4 && street && b.h>2.65){
          box80(bldBuilder,[x0,z0],[tx,tz],outN,yStreet,seg-.11,b.h*.50,.076,.065,b.h-.18,.07,gutter80);
        }
        if (old && b.h>6 && !bays.some(q=>q.b<groundH+.1&&q.t>groundH-.1))
          box(trimPool,seg/2,groundH,.07,seg,.17,.15);
      }

      const over=over79(b,i,isParty);
      if(over)extras79(b,i,over,kit79,bays);
      if(!opening)details76(b,i,{over,builder:bldBuilder,yStreet,groundAt,bays,parts:parts73,wall:tint,glass:glassModPool,idx,dark:framePool,trim:trimPool,iron:ironPool,addDoor,plain:!isParty&&!retail&&!side67&&!face69&&!checkedBays});
      for (let j=0;j<bays.length;j++){
        if(bays[j].own76)continue;
        const cell=bays[j], w=cell.r-cell.l,h=cell.t-cell.b;
        const u=(cell.l+cell.r)/2, y=(cell.b+cell.t)/2;
        if(cell.nov150){novomeskehoDeck150(b,i,cell,bldBuilder,yStreet,box,trimPool,glassModPool);continue;}
        if(cell.pair148){pairLoggia148(b,i,cell,bldBuilder,yStreet,box,trimPool,glassModPool);continue;}
        if(cell.west64&&renderWest64(b,i,cell,bldBuilder,yStreet,box,trimPool,glassModPool,ironPool))continue;
        if(cell.door63&&serviceDoor63(b,i,cell,bldBuilder,yStreet,groundAt,box,trimPool,glassModPool,ironPool))continue;
        if(cell.door62&&serviceDoor62(b,i,cell,bldBuilder,yStreet,groundAt,box,trimPool,glassModPool,ironPool))continue;
        if(cell.grille82)zeleznicnaGrille82(cell,box,ironPool);
        if(cell.shutter80)dobsinskehoBlind80(b,i,cell,bldBuilder,yStreet);
        if((cell.skol60||cell.druz61)&&schoolBay60(b,i,cell,bldBuilder,yStreet,box,trimPool,glassModPool,ironPool))continue;
        if((cell.loggia59||cell.triple59)&&schoolBay59(b,i,cell,bldBuilder,yStreet,box,trimPool,glassModPool))continue;
        if(cell.ceska58&&renderCeska58(b,i,cell,bldBuilder,yStreet,box,trimPool,ironPool,glassModPool))continue;
        if(cell.inset57&&renderEstateLoggia57(b,i,cell,bldBuilder,yStreet,box,trimPool,ironPool,glassModPool))continue;
        if(cell.detail56&&renderEstateBay56(b,i,cell,bldBuilder,yStreet,box,trimPool,ironPool,glassModPool))continue;
        if(idx===2147 && renderHouseLoggia48(b,i,cell,box,trimPool,glassModPool,ironPool,balconyPools.balconyPanelRed))continue;
        if(b.series?.tripleMalo && !cell.cellar && w >= 1.80){
          const depth=0.135, fw=0.055;
          const pt=(uu,yy,dd)=>[x0+tx*uu+nx*dd, yStreet+yy, z0+tz*uu+nz*dd];
          const seed=i*70+Math.round(u)+Math.round(y)*7;
          bldBuilder.addQuad('sashPane',
            pt(cell.l+0.015,cell.b+0.015,-depth), pt(cell.r-0.015,cell.b+0.015,-depth),
            pt(cell.r-0.015,cell.t-0.015,-depth), pt(cell.l+0.015,cell.t-0.015,-depth),
            [seed,0],[seed+0.999,0],[seed+0.999,1],[seed,1], outN, [0.05,0.085,0.115]);
          for(const sign of [-1,1]){
            box(trimPool,u+sign*(w-fw)/2,y,-depth/2,fw,h+0.004,depth+0.045);
            box(trimPool,u,y+sign*(h-fw)/2,-depth/2,w-2*fw+0.003,fw,depth+0.045);
          }
          // Real 3-pane white PVC ratio (25% / 50% / 25%) verified on atlas_603_22.jpg & atlas_604_24.jpg
          box(trimPool,cell.l+w*0.25,y,-depth+0.04,0.068,h-0.04,0.075);
          box(trimPool,cell.r-w*0.25,y,-depth+0.04,0.068,h-0.04,0.075);
          box(ironPool,u,cell.b-0.019,0.035,w+0.116,0.046,0.16);
          if(cell.balcony){
            apartmentBalcony((key,...args)=>box(balconyPools[key],...args),u,cell.b-.04,cell.deck,
              idx*100003+i*467+cell.axis,cell.row,railing(b));
          }
          continue;
        }
        if(cell.kind==='gate'){
          box(gatePool,u,y,-.015,w,h,.10);
          continue;
        }
        const pane=look&&(!cell.kind||cell.kind==='window')&&!Object.keys(cell).some(k=>/deck|pier|balcony|landing/.test(k)&&cell[k])
          &&photoWalls.pane(look,w,h,idx+i*7+j*3);
        if(pane){
          const [a,c,d,e]=pane.uv,out=.014;
          const at=(du,dv)=>{const uu=Math.max(.02,Math.min(seg-.02,u+du*pane.w/2));
            return [x0+tx*uu+nx*out,yStreet+Math.min(b.h-.04,y+dv*pane.h/2),z0+tz*uu+nz*out];};
          bldBuilder.addQuad(pane.mat,at(-1,-1),at(1,-1),at(1,1),at(-1,1),[a,c],[d,c],[d,e],[a,e],outN);
          continue;
        }
        const display=cell.kind==='shop';
        const glass=display ? shopGlassPool :
          old ? (idx%2?glassHistBPool:glassHistPool) : glassModPool;
        const depth=old?.205:house?.16:.125;
        // Set glazing behind the facade, with four solid reveals and a sill.
        // Leave the UVs of the inner pane independent of the building height.
        const reveal=frame69(idx,(old||house||apartment) ? trimPool : framePool,trimPool,framePool,true);
        const fw=Math.min(.052,w*.07,h*.07);
        box(glass,u,y,-depth,w-.015,h-.015,.028);
        for (const sign of [-1,1]){
          box(reveal,u+sign*(w-fw)/2,y,-depth/2,fw,h+.004,depth+.045);
          box(reveal,u,y+sign*(h-fw)/2,-depth/2,w-2*fw+.003,fw,depth+.045);
        }
        box(old?trimPool:ironPool,u,cell.b-.019,.035,w+.116,.046,.16);
        if(old){
          box(trimPool,u,cell.t+.043,.055,w+.21,.084,.116);
          for(const sign of [-1,1])box(trimPool,u+sign*(w+.084)/2,y,.03,.084,h+.05,.07);
        }
        if(display) {
          if(h>1.8)box(framePool,u,cell.t-.42,-.06,w,.054,.098);
          if(w>2.65)box(framePool,u,y,-.05,.065,h,.10);
        }
        if(cell.deck82&&zeleznicnaDeck82(b,i,cell,bldBuilder,yStreet,box,trimPool,ironPool))continue;
        if(cell.pier87&&loggia87(b,i,cell,bldBuilder,yStreet,(x,z)=>dem.surfaceAt(x,z)-yStreet,colliderGrid,box,trimPool))continue;
        if(cell.deck85&&deck85(b,i,cell,bldBuilder,yStreet,box,trimPool))continue;
        if(cell.deck80&&dobsinskehoDeck80(b,i,cell,bldBuilder,yStreet,box,trimPool))continue;
        if(cell.deck79&&janosikovaDeck79(b,i,cell,bldBuilder,yStreet,box,trimPool,glassModPool))continue;
        if(idx===4045&&cukrovarskaDeck74(b,i,cell,bldBuilder,yStreet,box,trimPool))continue;
        if(cell.deck59&&renderEstateDeck59(b,cell,box,balconyPools))continue;
        if(cell.balcony&&!(cell.deck56&&renderEstateDeck56(b,i,cell,bldBuilder,yStreet,box,trimPool,ironPool))) {
          apartmentBalcony((key,...args)=>box(balconyPools[key],...args),u,cell.b-.04,cell.deck,
            idx*100003+i*467+cell.axis,cell.row,railing(b));
        }
      }
      if(access && b.h>2.12){
        const doorW=workshop ? Math.min(3.8,seg-.8) : shop?1.32:1.04;
        // Choose a clear part of the ground floor without covering measured windows.
        const start=door ?? (idx===5138 && i===0 ? 11.2 : shop||workshop ? seg/2 : Math.min(1.65,seg/2));
        const options=door!=null ? [start] : [start,...Array.from({length:Math.floor(seg/.35)},(_,j)=>.35*j+.75)];
        const clear=v=>v-doorW/2>.16 && v+doorW/2<entrySpan-.16 &&
          bays.every(q=>q.l>v+doorW/2+.18 || q.r<v-doorW/2-.18 || q.b>groundAt(v)+2.36);
        const doors=block ? onFace.map(d=>d.x).filter(clear) :
          b.homeDoors?.[i]?.filter(clear) ?? options.filter(clear).slice(0,1);
        for(const u of doors){
          const stairs=onFace.find(d=>d.x===u)?.stairs;
          if(block&&b.series?.janosikova159&&i===1){
            janosikovaEntry159(b,u,bldBuilder,yStreet,dem,colliderGrid,addDoor);
            continue;
          }
          if(block&&b.svobodu153&&i===15){
            raisedEntry153(b,bldBuilder,yStreet,dem,colliderGrid,addDoor);
            continue;
          }
          if(block&&b.series?.approach147&&entry147(b,i,u,bldBuilder,yStreet,dem,colliderGrid,addDoor))continue;
          if(block&&idx===2629&&i===15&&has878(b)){
            entry878(b,u,bldBuilder,yStreet,dem,colliderGrid,addDoor);
            continue;
          }
          if(block&&idx===2603&&i===3&&skolskaEntry131(b,i,u,bldBuilder,yStreet,dem,colliderGrid,addDoor))continue;
          if(block&&idx===3128&&onFace[0]?.recess129){
            renderMillEntry129(b,i,aperture,bldBuilder,yStreet,groundAt(u),addDoor);
            continue;
          }
          if(block&&b.dobs88){
            const base=dobsEntry88(b,i,u,bldBuilder,yStreet,(x,z)=>dem.surfaceAt(x,z)-yStreet,colliderGrid,box,trimPool,framePool);
            addDoor(x0+tx*u,yStreet+base,z0+tz*u,nx,nz,tx,tz,rotY,1.14,2.16);
            continue;
          }
          if(block&&b.series?.host87&&(i===3||i===4)){
            const base=approach87(b,i,u,(x,z)=>dem.surfaceAt(x,z)-yStreet,box,trimPool,framePool,colliderGrid);
            addDoor(x0+tx*u,yStreet+base,z0+tz*u,nx,nz,tx,tz,rotY,1.12,2.16);
            continue;
          }
          if(block&&b.series?.dobs86&&i===0){
            const base=step86(b,u,(x,z)=>dem.surfaceAt(x,z)-yStreet,box,trimPool,framePool,ironPool,colliderGrid);
            addDoor(x0+tx*u,yStreet+base,z0+tz*u,nx,nz,tx,tz,rotY,1.04,2.16);
            continue;
          }
          if(b.series?.paired85){
            if(stairs?.back>.95)vestibule85(b,i,u,stairs,bldBuilder,yStreet);
            if(idx===2354&&i===1){
              const base=threshold85(b,u,(x,z)=>dem.surfaceAt(x,z)-yStreet,box,trimPool,framePool,colliderGrid);
              addDoor(x0+tx*u,yStreet+base,z0+tz*u,nx,nz,tx,tz,rotY,1.04,2.16);
              continue;
            }
          }
          if(block&&idx===4711&&i===0&&gorkehoEntry84(b,u,yStreet,groundAt(u),bldBuilder,colliderGrid,box,trimPool)){
            addDoor(x0+tx*u,yStreet+groundAt(u),z0+tz*u,nx,nz,tx,tz,rotY,1.43,2.18);
            continue;
          }
          if(b.roznavska83===i){
            const base=stairs?.base??groundAt(u);
            if(stairs)renderStairs({...stairs,separateCover:true},u,box,trimPool,framePool,ironPool,bldBuilder,colliderGrid,[x0,z0],[tx,tz],yStreet);
            roznavskaCanopy83(b,u,base,box,trimPool,framePool,ironPool);
            addDoor(x0+tx*u,yStreet+base,z0+tz*u,nx,nz,tx,tz,rotY,1.58,2.18);
            continue;
          }
          if(block&&idx===4347&&i===1&&zeleznicnaDoor82(b,i,u,box,trimPool,framePool)){
            addDoor(x0+tx*u,yStreet+groundAt(u),z0+tz*u,nx,nz,tx,tz,rotY,1.66,2.18);
            continue;
          }
          if(block&&(idx===2358||idx===2361)&&i===1){
            const entry=dobsinskehoEntry80(b,i,u,(x,z)=>dem.surfaceAt(x,z)-yStreet,box,trimPool,framePool,ironPool,colliderGrid);
            if(entry){
              addDoor(x0+tx*u,yStreet+entry.base,z0+tz*u,nx,nz,tx,tz,rotY,entry.width,2.16);
              continue;
            }
          }
          const porch=!stairs&&(idx===2381||idx===2384||idx===2202)
            ? walkup76(b,i,u,(x,z)=>dem.surfaceAt(x,z)-yStreet,box,trimPool,framePool,colliderGrid)
            : undefined;
          const landing=idx===5473&&!stairs ? cintorinskaEntry71(b,i,u,bldBuilder,yStreet,colliderGrid) : null;
          const base=stairs?.base??landing??porch??groundAt(u),free=b.h-base-.23;
          if(stairs){
            renderStairs(stairs,u,box,trimPool,framePool,ironPool,bldBuilder,colliderGrid,[x0,z0],[tx,tz],yStreet);
            addDoor(x0+tx*u+nx*stairs.back,yStreet+base,z0+tz*u+nz*stairs.back,nx,nz,tx,tz,rotY,1.04,2.16);
            continue;
          }
          if(workshop){
            const h=Math.min(3.45,free,...bays.filter(s=>s.l<u+doorW/2&&s.r>u-doorW/2).map(s=>s.b-base-.15));
            if(h>=1.8)box(gatePool,u,base+h/2,.045,doorW,h,.10);
          } else if (free>1.78) {
            addDoor(x0+tx*u,yStreet+base,z0+tz*u,nx,nz,tx,tz,rotY,doorW,Math.min(free,2.16));
            if(house && !b.sobotkaManor && !b.walk150) {
              renderHouseEntryWalkway90(bldBuilder,dem,x0+tx*u,yStreet+base,z0+tz*u,nx,nz,tx,tz,doorW,free,edgeClear[i]);
            }
            // The low landing on 2202_0 already serves as a canopy.
            const hasCustomCanopy = block && (idx===2202&&i===0&&porch!=null&&bays.some(c=>c.landing77)||renderEstateCanopy(b,i,u,yStreet+base,bldBuilder));
            if(hasCustomCanopy){
              renderBlockThreshold90(bldBuilder,dem,x0+tx*u,yStreet+base,z0+tz*u,nx,nz,tx,tz,doorW,free,true);
              continue;
            }
            if(block){
              const stdCanopy = free>2.51 && u>.88 && seg-u>.88 &&
                bays.every(q=>q.b>base+2.52||q.l>u+.89||q.r<u-.89);
              if(stdCanopy){
                box(framePool,u,base+2.378,.475,1.66,.08,.97);
                box(trimPool,u,base+2.43,.475,1.70,.037,1.01);
                box(ironPool,u+.62,base+1.23,.05,.14,.28,.085);
              }
              renderBlockThreshold90(bldBuilder,dem,x0+tx*u,yStreet+base,z0+tz*u,nx,nz,tx,tz,doorW,free,stdCanopy);
            }
          }
        }
      }
      if (shop && i === primaryStreetEdge && !b.square && b.s && b.h>=4.2 && seg>3.1 && typeof document!=='undefined') {
        const [title, sub, bgHex, fgHex, hasBalc] = b.s;
        const mx = (x0 + x1) * 0.5;
        const mz = (z0 + z1) * 0.5;
        const signW = Math.min(5.2, Math.max(2.8, seg * 0.52));
        const signH = Math.min(hasBalc ? 0.72 : 0.84, signW * 0.20);
        const signY = yStreet + Math.min(groundH - (hasBalc ? 0.58 : 0.48), hasBalc ? 2.96 : 3.10);
        const tex = makeShopSignTexture(title, sub, bgHex, fgHex);
        const sMat = new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.42,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        });
        const signMesh = new THREE.Mesh(new THREE.BoxGeometry(signW, signH, 0.14), sMat);
        signMesh.position.set(mx + nx * 0.16, signY, mz + nz * 0.16);
        signMesh.rotation.y = rotY;
        signMesh.castShadow = true;
        shopSignsGroup.add(signMesh);

        if (hasBalc && b.h >= 6.8 && seg >= 5.5) {
          addBalcony3D(mx, yStreet + groundH + 0.10, mz, nx, nz, tx, tz, rotY, Math.min(3.5, seg * 0.36), 0.88);
        }
      }
    }

    if(idx===1532||idx===5473)houseAerials71(b,bldBuilder,yStreet);
    renderWorkshopDetails56(b,bldBuilder,yStreet);
    renderMarketRoof59(b,bldBuilder,yStreet);
    renderReviewedRoofs(b,bldBuilder,yStreet);
    renderCentreDeck56(b,bldBuilder,yStreet);
    renderCampusRoof(b,bldBuilder,yStreet);
    if(block) {
      renderHTower(b,bldBuilder,yStreet);
      if(!renderRimavaRoof2350(b,bldBuilder,yStreet))renderRimava(b,bldBuilder,yStreet);
      renderRimavaAccess(b,dem,bldBuilder,colliderGrid,addDoor,trimPool,framePool,ironPool);
      renderMalo(b,bldBuilder,yStreet);
      renderRoznavska(b,bldBuilder,yStreet);
      renderTowerFoot144(b,bldBuilder,yStreet,dem);
      if(!renderEstateRoofs48(b,bldBuilder,yStreet))renderBlockRoof(b,bldBuilder,yStreet);
      renderApartmentRoofDetails(b,bldBuilder,yStreet);
      renderEstateRoof57(b,bldBuilder,yStreet);
      renderSlabDetails(b,bldBuilder,yStreet);
      renderBodona(b,bldBuilder,yStreet,entries);
    }
    // 5. Paved perimeter aprons around paneláky, supermarkets & industrial halls (v53: before the roofs, see apron53.js)
    const paveApron53 = () => buildingApron53(b, idx, cat, pts, flags, portal, dem, bldBuilder, narcisovaApron);
    const apronFirst = apronFirst53(idx) || apronFirst58(b);
    if (apronFirst) paveApron53();
    // 4. Watertight Shapely + Mapbox Earcut 3D Roofs with Real Overhangs & True Slope Normals!
    const rf = b.rf || { m: 'flat' };
    const eavePts = rf.e || pts;

    // Emit clean roof soffit (underside closing eave overhang gap when looking up from street!)
    if (idx!==2924 && rf.e && rf.e.length === pts.length) {
      for (let i = 0; i < pts.length; i++) {
        const j = (i + 1) % pts.length;
        const d0 = Math.hypot(eavePts[i][0] - pts[i][0], eavePts[i][1] - pts[i][1]);
        const d1 = Math.hypot(eavePts[j][0] - pts[j][0], eavePts[j][1] - pts[j][1]);
        if (d0 > 0.04 || d1 > 0.04) {
          bldBuilder.addQuad(
            'roofSoffit',
            [pts[i][0], yTop, pts[i][1]], [pts[j][0], yTop, pts[j][1]],
            [eavePts[j][0], yTop, eavePts[j][1]], [eavePts[i][0], yTop, eavePts[i][1]],
            [0, 0], [1, 0], [1, 1], [0, 1],
            [0, -1, 0]
          );
        }
      }
    }

    const pitchTriangle = (a, b, c) => {
      const [uv0, uv1, uv2] = pitchUV(a, b, c, eavePts[0], yTop);
      bldBuilder.addTri(roofKey, a, b, c, uv0, uv1, uv2, [0,1,0], roofRgb, true);
    };

    renderTerraceRail54(b,yTop,bldBuilder);
    renderHand56(b,yTop,bldBuilder);
    renderRoof67(b,yTop,bldBuilder,sectionWalls);
    attic73(b,yTop,bldBuilder);
    if(renderRoof78(b,bldBuilder,yTop,roofKey,roofRgb,sectionWalls,wallRgb))continue;
    if(renderRoof53(b,yTop,bldBuilder,roofKey,roofRgb,sectionWalls,gutterPool,wallRgb))continue;
    if(renderAerialRoof(b,yTop,bldBuilder,roofKey,roofRgb,sectionWalls,gutterPool,closeGables))continue;
    roofs: {
    if(b.aerial)break roofs;
    if(b.gym60)gymRoof60(b,yStreet,pitchTriangle);
    if(b.series?.rimava96&&rimavaRoof96(b,bldBuilder,yTop))continue;
    if(b.skultetyho72&&skultetyho72Roof(b,bldBuilder,yTop,pitchTriangle,wallRgb))continue;
    if(idx===2652&&novaRoof87(b,bldBuilder,yStreet,pitchTriangle))continue;
    if(idx===2985&&skolskaRoof98(b,bldBuilder,yTop,pitchTriangle))continue;
    if(cat==='house'&&housePitch68(b,bldBuilder,yStreet,pitchTriangle))continue;
    if(idx===1||idx===2774||idx===3301)civicAerials57(b,bldBuilder,yTop);
    if(cat==='house'&&housePitch66(b,bldBuilder,yStreet,pitchTriangle))continue;
    if(idx===939)renderPlantRoof58b(b,bldBuilder,yTop);
    if(idx===2605&&mladezeRoof89(b,bldBuilder,yStreet,pitchTriangle,ironPool,colliderGrid))continue;
    if(idx===2602&&mladezeRoof59(b,bldBuilder,yStreet,pitchTriangle))continue;
    if(b.hviezda73&&hviezdaRoof73(b,bldBuilder,yTop,pitchTriangle,wallRgb))continue;
    if(renderWhiteGable66(b,bldBuilder,yStreet,pitchTriangle))continue;
    if(renderYardRoof63(b,bldBuilder,yStreet,pitchTriangle))continue;
    if(renderPlantRoof59(b,bldBuilder,yTop,pitchTriangle))continue;
    if(renderPlantRoof60(b,bldBuilder,yTop,pitchTriangle,roofKey,roofRgb))continue;
    renderRoofLights60(b,bldBuilder,yStreet);
    if(renderPlantRoof61(b,bldBuilder,yTop,roofKey,roofRgb))continue;
    if(renderPlantRoof62(b,bldBuilder,yTop,pitchTriangle,roofKey,roofRgb))continue;
    if(renderPlantRoof62b(b,bldBuilder,yTop,pitchTriangle,roofKey,roofRgb))continue;
    if(b.bartok46){renderBartok46Roof(b,bldBuilder,yTop,roofKey,roofRgb);continue;}
    if(b.centreRoof49){renderCentreRoof49(b,bldBuilder,yTop,roofKey,roofRgb);continue;}
    if(b.bottova2909){roof2909(b,bldBuilder,yTop,roofKey,roofRgb);continue;}
    if(b.office4657){roof4657(b,bldBuilder,yTop,roofKey,roofRgb);continue;}
    if(b.civicRoof50){renderCivicRoof50(b,bldBuilder,yTop,roofKey,roofRgb);continue;}
    if(b.civicRoof54){renderCivicRoof54(b,bldBuilder,yTop,roofKey,roofRgb);continue;}
    if(b.civicRoof53){renderCivicRoof53(b,bldBuilder,yTop,roofKey,roofRgb);continue;}
    if(b.civicRoof58){renderCivicRoof58(b,bldBuilder,yTop,roofKey,roofRgb);continue;}
    if(b.publicRoof52){renderPublicRoof52(b,bldBuilder,yTop,roofKey,roofRgb);continue;}
    if(b.publicRoof51){renderPublicRoof51(b,bldBuilder,yTop,roofKey,roofRgb);continue;}
    if(b.centreRoof48){renderCentreRoof48(b,bldBuilder,yTop,roofKey,roofRgb);continue;}
    if(idx===5138 && renderCivicHip56(b,bldBuilder,yTop,pitchTriangle))continue;
    if(idx===2178 && renderTatraRoof(b,bldBuilder,yTop,pitchTriangle))continue;
    if(b.office4516 && renderRoof4516(b,bldBuilder,yTop,pitchTriangle,wallRgb))continue;
    if(renderCentreRoof58(b,bldBuilder,yStreet,pitchTriangle))continue;
    if(renderSmallRoofs49(b,bldBuilder,yTop,roofKey,roofRgb))continue;
    if(idx===2812&&renderBottovaDormer50(b,yTop,bldBuilder,roofKey,roofRgb)&&
       renderBottova65(b,bldBuilder,yStreet,pitchTriangle))continue;
    if(renderSmallRoofs50(b,yTop,bldBuilder,roofKey,roofRgb))continue;
    if(renderSmallRoofs51(b,yTop,bldBuilder,roofKey,roofRgb))continue;
    if(renderCentreRoof55(b,bldBuilder,yStreet,pitchTriangle,sectionWalls))continue;
    if(renderCentreRoof57(b,bldBuilder,yStreet,pitchTriangle))continue;
    if(renderSmallRoofs52(b,yTop,bldBuilder,roofKey,roofRgb,sectionWalls,gutterPool))continue;
    if(renderSmallRoofs53(b,yTop,bldBuilder,roofKey,roofRgb,sectionWalls,gutterPool))continue;
    if(renderStreetRoof55(b,yTop,bldBuilder,roofKey,roofRgb,sectionWalls,gutterPool))continue;
    if(renderSmallRoofs54(b,yTop,bldBuilder,roofKey,roofRgb,sectionWalls,gutterPool))continue;
    if(renderAnnexHallRoof59(b,yTop,bldBuilder,pitchTriangle))continue;
    if(renderWestSections55(b,yTop,bldBuilder,roofKey,roofRgb,sectionWalls))continue;
    foldedAttic60(b,yTop,bldBuilder,sectionWalls);
    if(idx===2793&&trznaHip85(b,bldBuilder,yTop,roofKey,roofRgb,sectionWalls,ironPool))continue;
    if((idx===4595||idx===4596)&&mikszath88(b,bldBuilder,yTop,roofKey,roofRgb,sectionWalls,ironPool))continue;
    if(renderCloudRoof90(b,yTop,bldBuilder,roofKey,roofRgb,sectionWalls,gutterPool))continue;
    if(idx===4572)hatvanihoLights103(b,bldBuilder,yTop);
    if(idx===6575&&b.okruzna121&&renderHouseSection({...b,c:'house'},yTop,bldBuilder,roofKey,roofRgb,sectionWalls,gutterPool))continue;
    if(renderHouseSection(b,yTop,bldBuilder,roofKey,roofRgb,sectionWalls,gutterPool))continue;
    if(renderHouseRoof44(b,yTop,bldBuilder,roofKey,roofRgb,gablePaint70(b,wallRgb)))continue;
    if(b.sobotkaWork)westYard(b,bldBuilder,dem);
    if(renderSobotkaSurvey49(b,bldBuilder,yTop))continue;
    if(renderSobotkaWorks(b,bldBuilder,yTop,roofKey,roofRgb,wallRgb))continue;
    if(renderSobotkaHome(b,yTop,bldBuilder,roofKey,roofRgb))continue;
    if(renderYardSections54(b,yTop,bldBuilder,roofKey,roofRgb))continue;
    if(renderGarageSurvey(b,yTop,bldBuilder,roofKey,roofRgb))continue;
    if(idx===2924){tompovaRoof(b,bldBuilder,pitchTriangle);continue;}
    }
    if (b.airborneRoof) {
      renderAirborneRoof(b,bldBuilder,yTop,roofKey,roofRgb,wallRgb);
    } else if (!b.aerial && (gymnasiumRoof58(b,bldBuilder,yTop,roofKey,roofRgb) ||
               renderIndustrialRoof58(b,bldBuilder,yTop,pitchTriangle) ||
               renderPublicRoof46(b,bldBuilder,yTop,pitchTriangle) ||
               renderPublicRoof45(b,bldBuilder,yTop,roofKey,roofRgb) ||
               renderCityProfile42(b,bldBuilder,yTop,roofKey,roofRgb) ||
               renderServicesRoof48(b,bldBuilder,yTop,roofKey,roofRgb) ||
               renderNorthRoof49(b,bldBuilder,yTop,roofKey,roofRgb) ||
               renderDepotRoof50(b,bldBuilder,yTop,roofKey,roofRgb) ||
               renderMlynskaRoof55(b,bldBuilder,yTop,roofKey,roofRgb) ||
               renderWorkshopRoof56(b,bldBuilder,yTop,roofKey,roofRgb) ||
               renderWorksRoof56b(b,bldBuilder,yTop,roofKey,roofRgb) ||
               renderIndustrialRoof57(b,bldBuilder,yTop,roofKey,roofRgb) ||
               renderIndustrialRoof54(b,bldBuilder,yTop,roofKey,roofRgb) ||
               renderWorkshopRoof53(b,bldBuilder,yTop,roofKey,roofRgb) ||
               renderBlueHalls53(b,bldBuilder,yTop,roofKey,roofRgb) ||
               renderShopRoof52(b,bldBuilder,yTop) ||
               renderYardRoof50(b,bldBuilder,yTop,roofKey,roofRgb) ||
               renderWorkshopRoof48(b,bldBuilder,yTop,roofKey,roofRgb) ||
               (idx===1379 && freshRoof80(b,bldBuilder,yTop)) ||
               (idx===2877 && courtRoof82(b,bldBuilder,yTop,roofKey,roofRgb)) ||
               renderRetailRoof47(b,bldBuilder,yTop,roofKey,roofRgb) ||
               renderSurveyRoof46(b,bldBuilder,yTop,roofKey,roofRgb) ||
               renderCommercialRoof45(b,bldBuilder,yTop,roofKey,roofRgb) ||
               industrialRoof(b,bldBuilder,yTop,roofKey,roofRgb,fullHeightNova63(b)))) {
      // The measured section replaces the roof only. Keep the apron below.
    } else if (!b.aerial && rowRoof(bldBuilder,b,yTop,roofKey,roofRgb)) continue;
    else if (rf.m === 'hip') {
      if(b.garageGable && renderGable(b.garageGable,b,yTop,bldBuilder,pitchTriangle,wallRgb))continue;
      if(renderHouseGable(b,yTop,bldBuilder,pitchTriangle,wallRgb))continue;
      let bestLen = 0, ux = 1, uz = 0;
      for (let i = 0; i < eavePts.length; i++) {
        const [x0, z0] = eavePts[i];
        const [x1, z1] = eavePts[(i + 1) % eavePts.length];
        const l = Math.hypot(x1 - x0, z1 - z0);
        if (l > bestLen) { bestLen = l; ux = (x1 - x0) / l; uz = (z1 - z0) / l; }
      }
      const vx = -uz, vz = ux;
      let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
      let cx = 0, cz = 0;
      for (const [px, pz] of eavePts) {
        cx += px; cz += pz;
        const u = px * ux + pz * uz;
        const v = px * vx + pz * vz;
        if (u < minU) minU = u; if (u > maxU) maxU = u;
        if (v < minV) minV = v; if (v > maxV) maxV = v;
      }
      cx /= eavePts.length; cz /= eavePts.length;
      const spanU = maxU - minU;
      const spanV = maxV - minV;
      const midV = 0.5 * (minV + maxV);
      const ridgeH = b.rise ?? Math.min(3.2, Math.max(1.45, Math.min(spanU, spanV) * 0.24));

      if (spanU > spanV * 1.24) {
        const inset = Math.min(rf.hipInset ?? spanV * 0.45, spanU * 0.32);
        const uA = minU + inset;
        const uB = maxU - inset;
        const rA = [uA * ux + midV * vx, yTop + ridgeH, uA * uz + midV * vz];
        const rB = [uB * ux + midV * vx, yTop + ridgeH, uB * uz + midV * vz];
        const dU = Math.max(0.1, uB - uA);
        for (let i = 0; i < eavePts.length; i++) {
          const [x0, z0] = eavePts[i];
          const [x1, z1] = eavePts[(i + 1) % eavePts.length];
          const t0 = Math.max(0, Math.min(1, ((x0 * ux + z0 * uz) - uA) / dU));
          const t1 = Math.max(0, Math.min(1, ((x1 * ux + z1 * uz) - uA) / dU));
          const pR0 = [rA[0] + (rB[0] - rA[0]) * t0, yTop + ridgeH, rA[2] + (rB[2] - rA[2]) * t0];
          const pR1 = [rA[0] + (rB[0] - rA[0]) * t1, yTop + ridgeH, rA[2] + (rB[2] - rA[2]) * t1];
          const rDist = Math.hypot(pR1[0] - pR0[0], pR1[2] - pR0[2]);
          const left = [x0, yTop, z0], right = [x1, yTop, z1];
          if (rDist < 0.00001) {
            pitchTriangle(left, right, pR0);
          } else {
            // Same diagonal as BucketBuilder.addQuad. A skewed eave and
            // ridge need separate UV frames even when they share vertices.
            pitchTriangle(left, right, pR1);
            pitchTriangle(left, pR1, pR0);
          }
        }
      } else {
        const peak = [cx, yTop + ridgeH, cz];
        for (let i = 0; i < eavePts.length; i++) {
          const [x0, z0] = eavePts[i];
          const [x1, z1] = eavePts[(i + 1) % eavePts.length];
          pitchTriangle([x0, yTop, z0], [x1, yTop, z1], peak);
        }
      }
    } else if (rf.m === 'mansard' && rf.k && rf.k.length) {
      // Watertight Shapely-buffer + Mapbox-earcut ring-with-holes sloped mansard!
      // Distinct wings may have different ridge elevations.
      let mH = b.rise ?? Math.min(2.4, Math.max(1.05, (rf.d || 1.2) * 1.18));
      let deckPairs = rf.k;
      const baseInset = Math.max(0.9, rf.d || 1.2);
      // Fix steep truncated-pyramid ("volcano") mansard roofs when SRF1/BU ridge rise
      // exceeds realistic mansard pitch (> ~48°): taper solid deck rings inward along
      // their short axis to form a crisp ~40° pitched Slovak roof ridge at exact mH!
      if (!b.west && !b.ringHeights && (cat === 'house' || cat === 'historic' || cat === 'industrial' || cat === 'commercial') && mH > baseInset * 1.15) {
        const ptInRing = (px, pz, ring) => {
          let inside = false;
          for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
            const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
            if (((zi > pz) !== (zj > pz)) && (px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-12) + xi)) inside = !inside;
          }
          return inside;
        };
        let taperedAll = true;
        const nextPairs = deckPairs.map(([dExt, dHoles]) => {
          if ((dHoles && dHoles.length) || dExt.length < 3) { taperedAll = false; return [dExt, dHoles]; }
          // Find principal axis along longest edge of this deck ring
          let bestL = 0, ux = 1, uz = 0;
          for (let i = 0; i < dExt.length; i++) {
            const [x0, z0] = dExt[i], [x1, z1] = dExt[(i + 1) % dExt.length];
            const l = Math.hypot(x1 - x0, z1 - z0);
            if (l > bestL) { bestL = l; ux = (x1 - x0) / l; uz = (z1 - z0) / l; }
          }
          const vx = -uz, vz = ux;
          let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
          for (const [px, pz] of dExt) {
            const u = px * ux + pz * uz, v = px * vx + pz * vz;
            if (u < minU) minU = u; if (u > maxU) maxU = u;
            if (v < minV) minV = v; if (v > maxV) maxV = v;
          }
          const midU = 0.5 * (minU + maxU), midV = 0.5 * (minV + maxV);
          const halfU = Math.max(0.5, 0.5 * (maxU - minU)), halfV = Math.max(0.4, 0.5 * (maxV - minV));
          const extra = Math.max(0, mH / 0.86 - baseInset);
          const scaleV = Math.max(0.08, 1 - extra / halfV);
          const scaleU = Math.max(0.50, 1 - (extra * 0.55) / halfU);
          if (scaleV >= 0.94) return [dExt, dHoles];
          const shrunk = dExt.map(([px, pz]) => {
            const u = midU + ((px * ux + pz * uz) - midU) * scaleU;
            const v = midV + ((px * vx + pz * vz) - midV) * scaleV;
            return [u * ux + v * vx, u * uz + v * vz];
          });
          // Guarantee every shrunk vertex remains strictly inside original dExt (zero self-intersection!)
          if (shrunk.every(([sx, sz]) => ptInRing(sx, sz, dExt))) {
            return [shrunk, dHoles];
          }
          taperedAll = false;
          return [dExt, dHoles];
        });
        deckPairs = nextPairs;
        if (!taperedAll) {
          mH = Math.min(mH, Math.max(2.3, baseInset * 1.32));
        }
      }
      const deckExteriors = deckPairs.map((dk) => dk[0]);

      // 1) Sloped skirt: earcut(eavePts, deckExteriors) guarantees 0 holes & 0 self-intersections!
      const skirt = triangulateEarcut(eavePts, deckExteriors);
      const outerCount = eavePts.length;
      const lifts=b.ringHeights && deckExteriors.flatMap((ring,j)=>ring.map(()=>b.ringHeights[j]));
      const level=i=>i<outerCount?yTop:yTop+(lifts?.[i-outerCount]??mH);
      for (let t = 0; t < skirt.indices.length; t += 3) {
        const i0 = skirt.indices[t], i1 = skirt.indices[t + 1], i2 = skirt.indices[t + 2];
        const a = skirt.allPts[i0], bb = skirt.allPts[i1], c = skirt.allPts[i2];
        const ya = level(i0);
        const yb = level(i1);
        const yc = level(i2);
        pitchTriangle([a[0], ya, a[1]], [bb[0], yb, bb[1]], [c[0], yc, c[1]]);
      }

      // 2) Cap each ridge at the same height as its skirt.
      for (const [j,[dExt, dHoles]] of deckPairs.entries()) {
        const capY=yTop+(b.ringHeights?.[j]??mH);
        const cap = triangulateEarcut(dExt, dHoles || []);
        for (let t = 0; t < cap.indices.length; t += 3) {
          const a = cap.allPts[cap.indices[t]], bb = cap.allPts[cap.indices[t + 1]], c = cap.allPts[cap.indices[t + 2]];
          bldBuilder.addTri(
            roofKey,
            [a[0], capY, a[1]], [bb[0], capY, bb[1]], [c[0], capY, c[1]],
            [a[0] / 3.6, a[1] / 3.6], [bb[0] / 3.6, bb[1] / 3.6], [c[0] / 3.6, c[1] / 3.6],
            [0, 1, 0], roofRgb
          );
        }
      }
    } else {
      // Flat roof with crisp parapet rim + Mapbox earcut watertight cap.
      // Školská 31/15: the survey includes the outside steps (22/23)
      // at street level. The parapet and upper wall join 21 to 24.
      const deckRing=deck722||(idx===2577&&b.publicEquipment46?[...pts.slice(0,22),...pts.slice(24)]:pts);
      {
        const yParapet = yTop + (cat === 'garage' ? 0.08 : 0.42);
        const rimMat = (cat === 'garage' || cat === 'tower' || cat === 'commercial' || cat === 'supermarket') ? 'trim80' : 'trimWhite';
        for (let i = 0; i < deckRing.length; i++) {
          const [x0, z0] = deckRing[i];
          const [x1, z1] = deckRing[(i + 1) % deckRing.length];
          const seg = Math.hypot(x1 - x0, z1 - z0);
          if (seg < 0.02) continue;
          const outN = [-(z1 - z0) / seg, 0, (x1 - x0) / seg];
          bldBuilder.addQuad(rimMat, [x0, yTop, z0], [x1, yTop, z1], [x1, yParapet, z1], [x0, yParapet, z0], [0, 0], [seg / 4, 0], [seg / 4, 0.2], [0, 0.2], outN, rimMat==='trim80'?[-1,-1,-1]:undefined);
        }
      }
      if(cat==='garage'&&westGarageDeck(b,yTop+.08,bldBuilder))continue;
      if(idx===4739)povstaniaRoof59(b,bldBuilder,yTop);
      if(idx===2774||idx===3668)civicEquipment56(b,bldBuilder,yTop);
      const cap = triangulateEarcut(deckRing, idx===1?depotRecesses57(b,bldBuilder,yTop):holes);
      for (let t = 0; t < cap.indices.length; t += 3) {
        const a = cap.allPts[cap.indices[t]], bb = cap.allPts[cap.indices[t + 1]], c = cap.allPts[cap.indices[t + 2]];
        bldBuilder.addTri(roofKey, [a[0], yTop + 0.08, a[1]], [bb[0], yTop + 0.08, bb[1]], [c[0], yTop + 0.08, c[1]], [a[0] / 5, a[1] / 5], [bb[0] / 5, bb[1] / 5], [c[0] / 5, c[1] / 5], [0, 1, 0], roofRgb);
      }
      if (idx === 4215 || idx === 4214) renderRisoSolarRoof161(b, bldBuilder, yTop);
    }

    if (!apronFirst) paveApron53();
  }

  finish73();
  finishRoof80(edgeClearance);
  drawKiosk84(buildings3d,bldBuilder,{glass:glassModPool,frame:framePool});
  drawTurrets83(buildings3d,bldBuilder,{glass:glassModPool,frame:framePool},colliderGrid);
  paint69(bldBuilder,mats);
  finish76(bldBuilder);
  if(dem?.aerialGround)renderAerialStructures(bldBuilder,dem,mats,colliderGrid,triangulateEarcut);

  // Build batched GPU InstancedMeshes (10 draw calls total for all 3D photorealistic windows, shopfronts, doors, trims & balconies!)
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  if(mats.winGlassModern?.isMaterial)mats.winGlassModern.userData.glazing=true;
  const trimMesh = trimPool.buildMesh(unitBox, mats.trimWhite, false, true);
  const frameMesh = framePool.buildMesh(unitBox, mats.winFrameDark, false, true);
  // The pane is the opaque back of a real hole in the masonry. Without
  // its depth in the shadow pass, sunlight projects a second window grid
  // through the entire block and onto the street behind it.
  const glassHistMesh = glassHistPool.buildMesh(unitBox, mats.winGlassArch, true, true);
  const glassHistBMesh = glassHistBPool.buildMesh(unitBox, mats.winGlassArchB, true, true);
  const glassModMesh = glassModPool.buildMesh(unitBox, mats.winGlassModern, true, true);
  const shopGlassMesh = shopGlassPool.buildMesh(unitBox, mats.shopGlass, true, true);
  const shopDoorMesh = shopDoorPool.buildMesh(unitBox, mats.shopDoorArch, false, false);
  const ironMesh = ironPool.buildMesh(unitBox, mats.balconyIron, false, true);

  for(let i=0;i<gateVariants.length;i++) {
    const mesh=gateVariants[i].buildMesh(unitBox,mats['gateSteel'+i],true,true);
    if(mesh && i===6)gateTints.forEach((colour,j)=>mesh.setColorAt(j,colour));
    if(mesh)root.add(mesh);
  }
  for(const key of ['balconyPanel','balconyPanelRed','balconyClay','balconyLeaf']){
    const mesh=balconyPools[key].buildMesh(unitBox,mats[key],true,true);
    if(mesh)root.add(mesh);
  }
  gates78.addTo(root,unitBox);
  const gateMesh = gatePool.buildMesh(unitBox, mats.garageWall, true, true);
  if (gateMesh) root.add(gateMesh);
  if (trimMesh) root.add(trimMesh);
  if (frameMesh) root.add(frameMesh);
  frames69(root,unitBox,mats);
  if (glassHistMesh) root.add(glassHistMesh);
  if (glassHistBMesh) root.add(glassHistBMesh);
  if (glassModMesh) root.add(glassModMesh);
  if (shopGlassMesh) root.add(shopGlassMesh);
  if (shopDoorMesh) root.add(shopDoorMesh);
  if (ironMesh) root.add(ironMesh);
  root.add(shopSignsGroup);

  return root;
}
