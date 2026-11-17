// One-off: geocode the public place names of the Game Bible atlas with OpenStreetMap Nominatim.
// Sends only public place names. Output is committed to migration/data/lifesium-atlas-places.json.
const fs = require('fs');
const out = 'migration/data/lifesium-atlas-places.json';
// [key, display name, query, category, zone]
const P = [
  ['nai_harn_lake','Nai Harn Lake','Nai Harn Lake, Phuket','nature','south'],
  ['nai_harn_beach','Nai Harn Beach','Nai Harn Beach, Phuket','beach','south'],
  ['laem_phromthep','Laem Phromthep','Laem Phromthep, Phuket','viewpoint','south'],
  ['black_rock_viewpoint','Black Rock Viewpoint','Black Rock Viewpoint, Rawai, Phuket','viewpoint','south'],
  ['windmill_viewpoint','Windmill Viewpoint','Windmill Viewpoint, Phuket','viewpoint','south'],
  ['ya_nui_beach','Ya Nui Beach','Ya Nui Beach, Phuket','beach','south'],
  ['rawai_seafood_market','Rawai Seafood Market','Rawai Seafood Market, Phuket','market','south'],
  ['chalong_pier','Chalong Pier','Chalong Pier, Phuket','pier','south'],
  ['rawai_beach','Rawai','Rawai Beach, Phuket','cafe','south'],
  ['rawai_kite','Rawai kite spot','Friendship Beach, Rawai, Phuket','watersport','south'],
  ['big_buddha','Big Buddha','Big Buddha, Phuket','temple','south'],
  ['wat_chalong','Wat Chalong','Wat Chalong, Phuket','temple','south'],
  ['soi_ta_iad','Soi Ta-iad Muay Thai','Soi Ta-iad, Chalong, Phuket','gym','south'],
  ['rawai_pier','Rawai fishing pier','Rawai Pier, Phuket','pier','south'],
  ['kata_noi_beach','Kata Noi Beach','Kata Noi Beach, Phuket','beach','west'],
  ['kata_beach','Kata Beach','Kata Beach, Phuket','watersport','west'],
  ['karon_viewpoint','Karon Viewpoint','Karon Viewpoint, Phuket','viewpoint','west'],
  ['karon_beach','Karon Beach','Karon Beach, Phuket','beach','west'],
  ['freedom_beach','Freedom Beach','Freedom Beach, Phuket','beach','west'],
  ['paradise_beach','Paradise Beach','Paradise Beach, Patong, Phuket','beach','west'],
  ['kamala_beach','Kamala Beach','Kamala Beach, Phuket','beach','west'],
  ['surin_beach','Surin Beach','Surin Beach, Phuket','beach','west'],
  ['mai_khao_beach','Mai Khao Beach','Mai Khao Beach, Phuket','beach','north'],
  ['sirinat_park','Sirinat National Park','Sirinat National Park, Phuket','nature','north'],
  ['nai_yang_beach','Nai Yang Beach','Nai Yang Beach, Phuket','watersport','north'],
  ['nai_thon_beach','Nai Thon Beach','Nai Thon Beach, Phuket','beach','north'],
  ['bang_tao_beach','Bang Tao Beach','Bang Tao Beach, Phuket','beach','north'],
  ['thalang_road','Thalang Road','Thalang Road, Phuket Town','landmark','town_east'],
  ['khao_rang','Khao Rang Viewpoint','Khao Rang, Phuket','viewpoint','town_east'],
  ['monkey_hill','Monkey Hill','Monkey Hill, Phuket','nature','town_east'],
  ['saphan_hin','Saphan Hin Park','Saphan Hin, Phuket','park','town_east'],
  ['banzaan_market','Banzaan Fresh Market','Banzaan Fresh Market, Patong, Phuket','market','town_east'],
  ['chillva_market','Chillva Market','Chillva Market, Phuket','market','town_east'],
  ['naka_market','Naka Weekend Market','Naka Weekend Market, Phuket','market','town_east'],
  ['jui_tui_shrine','Jui Tui Shrine','Jui Tui Shrine, Phuket','temple','town_east'],
  ['cape_panwa','Cape Panwa','Cape Panwa, Phuket','cafe','town_east'],
  ['bang_pae_waterfall','Bang Pae Waterfall','Bang Pae Waterfall, Phuket','nature','inland'],
  ['ton_sai_waterfall','Ton Sai Waterfall','Ton Sai Waterfall, Phuket','nature','inland'],
  ['kathu_waterfall','Kathu Waterfall','Kathu Waterfall, Phuket','nature','inland'],
  ['kathu_wake_park','Phuket Wake Park','Phuket Wake Park, Kathu','watersport','inland'],
  ['kathu_zipline','Kathu zipline','Flying Hanuman, Kathu, Phuket','adventure','inland'],
  ['coral_island','Coral Island','Koh Hey, Phuket','island','islands'],
  ['racha_island','Racha Island','Koh Racha Yai','island','islands'],
  ['phi_phi','Phi Phi','Koh Phi Phi Don','island','islands'],
  ['phang_nga_bay','Phang Nga Bay','Phang Nga Bay','island','islands'],
  ['koh_yao_noi','Koh Yao Noi','Koh Yao Noi','island','islands'],
  ['similan_islands','Similan Islands','Similan Islands','island','islands'],
];
(async () => {
  const done = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : {};
  for (const [key, name, q, category, zone] of P) {
    if (done[key]?.lat) continue;
    const url = 'https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(q);
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'lyfe-atlas-geocoder/1.0' } });
      const j = await r.json();
      done[key] = j[0] ? { name, category, zone, lat: +(+j[0].lat).toFixed(5), lng: +(+j[0].lon).toFixed(5), osm: j[0].display_name.slice(0, 120) } : { name, category, zone, lat: null, lng: null };
    } catch (e) { done[key] = { name, category, zone, lat: null, lng: null, error: String(e).slice(0, 80) }; }
    console.log(key, done[key].lat, done[key].lng);
    fs.writeFileSync(out, JSON.stringify(done, null, 1));
    await new Promise((s) => setTimeout(s, 1200));
  }
  console.log('missing:', Object.entries(done).filter(([, v]) => !v.lat).map(([k]) => k).join(', ') || 'none');
})();
