const fs = require('node:fs');
const path = require('node:path');
module.exports = fs.existsSync(path.join(__dirname, '../videos/vita-tower-publicitario.mp4'));
