const NodeCache = require('node-cache');

const DOCTOR_CACHE_KEY = 'doctors_list';
const DOCTOR_CACHE_TTL_SECONDS = 60;

const doctorCache = new NodeCache({
  stdTTL: DOCTOR_CACHE_TTL_SECONDS,
  checkperiod: 15,
});

function getCachedDoctors() {
  return doctorCache.get(DOCTOR_CACHE_KEY);
}

function setCachedDoctors(doctors) {
  return doctorCache.set(DOCTOR_CACHE_KEY, doctors, DOCTOR_CACHE_TTL_SECONDS);
}

function invalidateDoctorCache() {
  return doctorCache.del(DOCTOR_CACHE_KEY);
}

function getDoctorCacheTtl() {
  return doctorCache.getTtl(DOCTOR_CACHE_KEY);
}

module.exports = {
  doctorCache,
  DOCTOR_CACHE_KEY,
  DOCTOR_CACHE_TTL_SECONDS,
  getCachedDoctors,
  setCachedDoctors,
  invalidateDoctorCache,
  getDoctorCacheTtl,
};
