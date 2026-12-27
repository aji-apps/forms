function jRecent(u){try{const v=JSON.parse(localStorage.getItem(jRecKey(u))||`{}`);return v&&typeof v===`object`&&!Array.isArray(v)?v:{}}catch{return {}}}
