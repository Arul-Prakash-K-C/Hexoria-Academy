const { Client } = require('pg');
const client = new Client({ connectionString: 'postgresql://postgres:Aarul1a333@@localhost:5432/postgres' });
client.connect().then(async () => {
  try {
    const res = await client.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'certificates'");
    console.log(res.rows);
  } catch(e) { console.error(e); }
  finally { client.end(); }
});
