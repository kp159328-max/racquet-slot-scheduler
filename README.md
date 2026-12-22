# Racquet Slot Scheduler

Sports court booking web app for Badminton, Table Tennis, and Lawn Tennis courts.

## Features
- **Visual Slot Grid**: Select a date and sport to view courts (Badminton Court 1, Badminton Court 2, TT Table 1, TT Table 2, Tennis Court) and 1-hour time slots from 6:00 AM to 10:00 PM, showing Available (green), Booked (red), and Coaching/Maintenance (yellow).
- **Instant Booking Modal**: Click an available slot to book with Player Name, Phone/ID, and Match Type (Singles - 2 players or Doubles - 4 players), with double-booking prevention.
- **My Bookings Page**: View upcoming court reservations and cancel bookings.
- **Admin & Coach Dashboard**: Password-protected panel to add new courts, block time slots for official coaching, or mark courts Under Maintenance.

## Development

Prerequisites: Node.js and npm (or nvm).

```sh
git clone <this-repository-url>
cd <repository-name>
npm install
npm run dev