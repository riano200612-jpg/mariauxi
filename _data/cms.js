module.exports = async () => {
  const { loadSite } = await import('../lib/site.mjs');
  return loadSite();
};
