const EventEmitter = require('node:events');

const appointmentEvents = new EventEmitter();
const REMINDER_DELAY_MS = 2000;

appointmentEvents.on('appointment-booked', (payload) => {
  try {
    const { appointmentNo, doctorName, date, timeSlot } = payload || {};
    console.log(
      `[REMINDER] start ${new Date().toISOString()} | #${appointmentNo} (${doctorName}, ${date} ${timeSlot})`
    );

    const timer = setTimeout(() => {
      try {
        console.log(
          `[REMINDER] done ${new Date().toISOString()} | SMS reminder sent for #${appointmentNo}`
        );
      } catch (err) {
        console.error(
          `[REMINDER] error ${new Date().toISOString()} | ${err.message}`
        );
      }
    }, REMINDER_DELAY_MS);

    if (typeof timer.unref === 'function') {
      timer.unref();
    }
  } catch (err) {
    console.error(
      `[REMINDER] error ${new Date().toISOString()} | ${err.message}`
    );
  }
});

module.exports = appointmentEvents;
