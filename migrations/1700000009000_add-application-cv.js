exports.shorthands = undefined;

// Which CV was used for an application
exports.up = (pgm) => {
  pgm.addColumns('applications', {
    cv_file_id: {
      type: 'uuid',
      notNull: false,
      references: 'cv_files(id)',
      onDelete: 'SET NULL'
    }
  });
};

exports.down = (pgm) => {
  pgm.dropColumns('applications', ['cv_file_id']);
};
