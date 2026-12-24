// ภาพถ่ายจาก Wikimedia Commons (สัญญาอนุญาต Creative Commons ต้องแสดงชื่อผู้ถ่าย)
const Photos = (() => {
  const T = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/', F = 'https://commons.wikimedia.org/wiki/File:';
  const river = 'Mae_Nam_Pattani_%28Amphoe_Mueang_Yala%29.jpg', betong = '%E0%B9%80%E0%B8%A1%E0%B8%B7%E0%B8%AD%E0%B8%87%E0%B9%80%E0%B8%9A%E0%B8%95%E0%B8%87_-_panoramio.jpg', canal = 'Unnamed_Road%2C_Tambon_Yabi%2C_Amphoe_Nong_Chik%2C_Chang_Wat_Pattani_94170%2C_Thailand_-_panoramio_%281%29.jpg';
  const hero = { src: T + '0/00/' + river + '/1280px-' + river, page: F + river, cap: 'แม่น้ำปัตตานี อำเภอเมืองยะลา', by: 'Pchaas', lic: 'CC BY-SA 4.0' };
  const places = [
    { src: 'https://upload.wikimedia.org/wikipedia/commons/8/82/Pattani_Central_Mosque.jpg', page: F + 'Pattani_Central_Mosque.jpg', cap: 'มัสยิดกลางปัตตานี', by: 'Poakpong', lic: 'CC BY 2.0' },
    { src: T + 'f/fb/' + betong + '/960px-' + betong, page: F + betong, cap: 'เมืองเบตง จังหวัดยะลา', by: 'shababpsu', lic: 'CC BY-SA 3.0' },
    { src: T + '6/64/' + canal + '/960px-' + canal, page: F + canal, cap: 'คลองส่งน้ำ อำเภอหนองจิก ปัตตานี', by: 'กิตติ เลขะกุล', lic: 'CC BY 3.0' }
  ];
  const credit = p => `<a href="${p.page}" target="_blank" rel="noopener">ภาพ: ${p.by}, ${p.lic}</a>`;
  return { hero, places, credit };
})();
