const db = require('./_db');

// Contador social (prova social na página inicial).
module.exports = async (req, res) => {
  try {
    const data = await db.load();
    return db.send(res, 200, { jobs: data.jobs.length, candidates: data.candidates.length, total: data.jobs.length + data.candidates.length });
  } catch (err) { return db.handleError(res, err); }
};
