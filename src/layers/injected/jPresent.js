function jPresent(value,formula=false){const v=String(value??``).trim();return !!v&&!/^[-–—ـ]+$/.test(v)&&!(formula&&v===`0`)}
