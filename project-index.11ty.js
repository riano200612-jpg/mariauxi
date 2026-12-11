const fs = require('node:fs');
const path = require('node:path');
module.exports = class {
  data() { return { permalink: '/project-index.json', layout: false, eleventyExcludeFromCollections: true }; }
  render() {
    return JSON.stringify(fs.readdirSync(path.join(__dirname, 'contenido', 'proyectos'), { withFileTypes: true })
      .filter(entry => entry.isFile() && /^[a-z0-9_-]+\.md$/i.test(entry.name))
      .map(entry => ({ name: entry.name, path: 'contenido/proyectos/' + entry.name, type: 'file' }))
      .sort((a, b) => a.name.localeCompare(b.name)));
  }
};
