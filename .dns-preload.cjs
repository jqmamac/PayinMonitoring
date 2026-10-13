const dns = require('dns');
try {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch (e) {}

const origLookup = dns.lookup;
dns.lookup = function(hostname, options, callback) {
  if (typeof options === 'function') {
    callback = options;
    options = {};
  }

  origLookup(hostname, options, (err, address, family) => {
    if (err && err.code === 'ENOTFOUND') {
      dns.resolve4(hostname, (resErr, addresses) => {
        if (resErr || !addresses || addresses.length === 0) {
          return callback(err);
        }
        if (options && options.all) {
          return callback(null, addresses.map(addr => ({ address: addr, family: 4 })));
        }
        return callback(null, addresses[0], 4);
      });
    } else {
      callback(err, address, family);
    }
  });
};
