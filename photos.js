// ภาพถ่ายจาก Wikimedia Commons (สัญญาอนุญาต Creative Commons ต้องแสดงชื่อผู้ถ่าย)
const Photos = (() => {
  const T = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/', F = 'https://commons.wikimedia.org/wiki/File:';
  const river = 'Mae_Nam_Pattani_%28Amphoe_Mueang_Yala%29.jpg';
  const hero = { src: T + '0/00/' + river + '/1280px-' + river, page: F + river, cap: 'แม่น้ำปัตตานี อำเภอเมืองยะลา', by: 'Pchaas', lic: 'CC BY-SA 4.0' };
  const credit = p => `<a href="${p.page}" target="_blank" rel="noopener">ภาพ: ${p.by}, ${p.lic}</a>`;
  return { hero, credit };
})();
