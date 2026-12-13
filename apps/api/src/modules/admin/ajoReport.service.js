// Read-only view of every Ajo plan for the admin panel.
const AjoPlan = require('../../models/AjoPlan');
const AjoContribution = require('../../models/AjoContribution');
const AjoPayout = require('../../models/AjoPayout');

// 'forced' means settled without money being collected, so only 'paid' counts
// towards what was actually contributed.
const sum = async (Model, match) => {
  const [row] = await Model.aggregate([{ $match: match }, { $group: { _id: null, total: { $sum: '$amountKobo' } } }]);
  return row?.total ?? 0;
};

const person = (u) => (u ? {
  _id: u._id,
  name: `${u.firstName} ${u.lastName}`,
  phone: u.phone?.number ?? null,
} : null);

const getAjoPlans = async ({ page = 1, limit = 30, status = '', mode = '' } = {}) => {
  const filter = {};
  if (status) filter.status = status;
  if (mode) filter.mode = mode;

  const running = { status: { $in: ['forming', 'active'] } };
  const [plans, total, activePlans, people, totalContributed, totalPaidOut] = await Promise.all([
    AjoPlan.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit)
      .populate('creatorId', 'firstName lastName phone')
      .populate('members.userId', 'firstName lastName phone')
      .lean(),
    AjoPlan.countDocuments(filter),
    AjoPlan.countDocuments({ status: 'active' }),
    AjoPlan.distinct('members.userId', running),
    sum(AjoContribution, { status: 'paid' }),
    sum(AjoPayout, { status: 'paid' }),
  ]);

  const contributions = await AjoContribution.find({ planId: { $in: plans.map((p) => p._id) } })
    .select('planId userId cycleNumber status amountKobo')
    .lean();

  return {
    plans: plans.map((plan) => {
      const own = contributions.filter((c) => String(c.planId) === String(plan._id));
      const thisCycle = own.filter((c) => c.cycleNumber === plan.currentCycle);
      // Group payouts go in shuffled order, one member per cycle.
      const nextId = plan.status === 'active' && plan.mode === 'group'
        ? plan.rotationOrder?.[plan.currentCycle - 1]
        : null;
      const members = plan.members.map((m) => {
        const id = String(m.userId?._id);
        return {
          ...person(m.userId),
          position: m.position ?? null,
          cycleStatus: thisCycle.find((c) => String(c.userId) === id)?.status ?? null,
          contributedKobo: own
            .filter((c) => String(c.userId) === id && c.status === 'paid')
            .reduce((n, c) => n + c.amountKobo, 0),
        };
      });
      return {
        _id: plan._id,
        name: plan.name,
        mode: plan.mode,
        status: plan.status,
        frequency: plan.frequency,
        intervalDays: plan.intervalDays ?? null,
        amountKobo: plan.amountKobo,
        totalSlots: plan.totalSlots,
        totalCycles: plan.totalCycles,
        currentCycle: plan.currentCycle,
        nextDueDate: plan.nextDueDate ?? null,
        createdAt: plan.createdAt,
        creator: person(plan.creatorId),
        nextRecipient: members.find((m) => nextId && String(m._id) === String(nextId))?.name ?? null,
        contributedKobo: members.reduce((n, m) => n + m.contributedKobo, 0),
        members,
      };
    }),
    total,
    page,
    pages: Math.ceil(total / limit),
    summary: { activePlans, peopleSaving: people.length, totalContributed, totalPaidOut },
  };
};

module.exports = { getAjoPlans };
