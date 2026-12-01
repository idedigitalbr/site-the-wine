ALTER TABLE system_reservation_settings
  ALTER COLUMN reservation_whatsapp_number SET DEFAULT '559192793187';

UPDATE system_reservation_settings
  SET reservation_whatsapp_number = '559192793187'
  WHERE reservation_whatsapp_number = '5591984040710';
