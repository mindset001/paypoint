const router = require('express').Router();
const { authenticate, authorize } = require('../../middlewares/auth.middleware');
const { success } = require('../../utils/response');
const agentService = require('./agent.service');

router.get('/earnings', authenticate, authorize('agent'), async (req, res, next) => {
  try {
    return success(res, await agentService.getEarnings(req.user._id), 'Earnings fetched');
  } catch (err) {
    next(err);
  }
});

router.get('/markups', authenticate, authorize('agent'), async (req, res, next) => {
  try {
    return success(res, await agentService.getMarkups(req.user._id), 'Markups fetched');
  } catch (err) {
    next(err);
  }
});

router.put('/markups', authenticate, authorize('agent'), async (req, res, next) => {
  try {
    return success(res, await agentService.setMarkups(req.user._id, req.body), 'Prices saved');
  } catch (err) {
    next(err);
  }
});

router.get('/sales', authenticate, authorize('agent'), async (req, res, next) => {
  try {
    return success(res, await agentService.getSales(req.user._id), 'Sales fetched');
  } catch (err) {
    next(err);
  }
});

module.exports = router;
