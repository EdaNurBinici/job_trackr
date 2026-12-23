// Copies of uploaded files, so they survive restarts on hosts with a temporary disk
exports.up = (pgm) => {
  pgm.createTable('file_blobs', {
    storage_key: { type: 'text', primaryKey: true },
    data: { type: 'bytea', notNull: true },
    created_at: { type: 'timestamp', notNull: true, default: pgm.func('NOW()') },
  });
};

exports.down = (pgm) => {
  pgm.dropTable('file_blobs');
};
