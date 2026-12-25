const { Router } = require('express');
const validate = require('../middleware/validate');
const requireAuth = require('../middleware/auth');
const {
  createApplicationSchema,
  updateApplicationSchema,
  listQuerySchema,
} = require('../validators/schemas');
const ctrl = require('../controllers/applicationController');

const router = Router();
router.use(requireAuth);

router.get('/stats', ctrl.stats);
router.get('/', validate(listQuerySchema, 'query'), ctrl.list);
router.post('/', validate(createApplicationSchema), ctrl.create);
router.get('/:id', ctrl.getOne);
router.patch('/:id', validate(updateApplicationSchema), ctrl.update);
router.delete('/:id', ctrl.remove);

module.exports = router;
