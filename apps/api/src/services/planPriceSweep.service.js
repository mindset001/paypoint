// Checks every priced plan on a timer, so a change is caught even when nobody
// is browsing. Kept apart from the guard, which the VTU services import.
const dataService = require('../modules/vtu/data/data.service');
const examService = require('../modules/vtu/exam/exam.service');
const dataPlanPricing = require('./dataPlanPricing.service');
const examPlanPricing = require('./examPlanPricing.service');
const priceGuard = require('./planPriceGuard.service');

const sweep = async () => {
  const dataPrices = await dataPlanPricing.getAllPrices();
  if (Object.keys(dataPrices).length) {
    const packages = [];
    for (const { network, catalogKey } of dataService.getAllNetworkCatalogs()) {
      try {
        // eslint-disable-next-line no-await-in-loop
        packages.push(...await dataService.getRawPlans(network, catalogKey));
      } catch (err) {
        console.error(`[plan-price] could not check ${network}/${catalogKey}:`, err.message);
      }
    }
    await priceGuard.review('data', packages, dataPrices);
  }

  const examPrices = await examPlanPricing.getAllPrices();
  if (Object.keys(examPrices).length) {
    await priceGuard.review('exam', await examService.getRawPlans(), examPrices);
  }
};

module.exports = { sweep };
