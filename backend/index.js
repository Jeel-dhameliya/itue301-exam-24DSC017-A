// MediSlot Express.js Backend — Prepared for Tasks 2-5
const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'MediSlot Backend' });
});

const PORT = process.env.PORT || 5000;
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`MediSlot backend running on port ${PORT}`);
  });
}

module.exports = app;
