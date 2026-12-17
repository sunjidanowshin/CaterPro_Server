# **Assignment-10\_CAT\_0015**

# ***Explanation Video:[assignment-10-cat-15.mp4](https://drive.google.com/file/d/1S74jXq0_pfNCdogjoCCeb_X6g01M0q72/view?usp=sharing)***

# ---

# **Assignment \- 10: CaterPro – Catering Service Management Platform**

---

**Dear Candidates,**

We are pleased to inform you that you have successfully passed the first round of the selection process\!

Your application and skills have impressed us, and we are excited to move forward with you in the next stages. We are excited to have you explore this opportunity with us.

This project is designed to assess your skills, creativity, and problem-solving abilities. It will help us understand how you approach challenges and your ability to deliver high-quality solutions.

---

## **Project Name: CaterPro – Catering Service Management Platform**

### **Project Overview and Discussion**

**What is CaterPro?**

CaterPro is an online catering service management platform that connects customers with professional catering businesses. Customers can explore catering packages, browse menus, request catering services for their events, customize their requirements, and manage their bookings through a single platform.

Catering businesses can register on the platform and manage their services, catering packages, menus, event requests, bookings, and customer orders through their dedicated dashboards.

The platform will provide a centralized system for managing catering services, reducing the need for customers to communicate with catering businesses through multiple channels.

**Why should we develop this project?**

Booking catering services for weddings, birthdays, corporate meetings, family gatherings, and other events can be complicated.

Customers often need to contact multiple catering businesses to compare packages, discuss menus, negotiate prices, and confirm availability.

Similarly, catering businesses need an organized system to manage customer inquiries, event schedules, menus, payments, and ongoing bookings.

CaterPro aims to solve these problems by providing:

* A centralized platform for discovering and comparing catering services.  
* An organized booking and event management system.  
* A dedicated dashboard for catering businesses.  
* Transparent package pricing and quotation management.  
* Secure online payment facilities.  
* An efficient way to manage customer requests and event schedules.

**How does the system work?**

The platform will have three stakeholders:

1. **Admin:** Manages the entire platform, including catering managers, users, service categories, and platform activities.  
2. **Catering Manager:** Manages catering packages, menus, customer requests, confirmed bookings, and event completion.  
3. **Customer:** Explores catering services, requests bookings, makes payments, and tracks event progress.

**Example workflow:**

1. A customer visits CaterPro and explores available catering packages.  
2. The customer selects a package and views its fixed price, included menu items, and other details.  
3. The customer submits a booking request by providing event information, including event date, location, expected number of guests, and special requirements.  
4. The Catering Manager receives the booking request and reviews the event details.  
5. The Catering Manager can accept or reject the booking request based on availability and other requirements.  
6. Once the manager accepts the request, the booking becomes Confirmed. No payment is required at this stage.  
7. The Catering Manager prepares for the event and updates its progress.  
8. After successfully completing the catering service, the manager marks the booking as Completed.  
9. The customer can now pay the full booking amount through the integrated payment gateway.  
10. After successful payment verification, the payment status is updated to Paid.  
11. The customer can submit a review for the completed catering service.

---

## **Ensure the Following Things to Get 100% Marks (No Marks Will Be Mentioned)**

* Include at least **20 meaningful commits on the client side** and **12 meaningful commits on the server side** with descriptive commit messages.  
* Include a README file with the project name, purpose, live URL, key features, and npm packages used.  
* Secure frontend configuration keys using environment variables.  
* Secure your MongoDB credentials using environment variables.  
* Create a professional design that attracts recruiters. Ensure proper color contrast, alignment, spacing, and consistency.  
* Avoid generic designs. Your website should have a unique visual identity and a professional appearance.  
* If we find your project similar to any project from your previous modules, conceptual sessions, or assignments, you will receive 0 and may miss the opportunity for upcoming rewards.

## **Deployment Guideline**

If your deployment is not working correctly, you will receive 0 and may miss the opportunity for upcoming rewards.

* Ensure that your server works perfectly in production without CORS, 404, or 504 errors.  
* Ensure that your live link works correctly and does not display errors when landing on the website.  
* Ensure that refreshing any route does not result in an error.  
* Logged-in users must not be redirected to the login page when refreshing a private route.  
* Ensure that authentication and authorization work correctly in production.  
* Ensure that payment functionality works correctly in the deployed environment.

---

## **Layout & Page Structure**

### **1\. Navbar Requirements**

Create a responsive navbar with the following requirements:

* Display the CaterPro logo and website name.  
* Include navigation links: Home, Catering Services, About Us, and Contact.  
* Display Login and Register buttons for unauthenticated users.  
* Display the user's profile image and a dropdown menu after login.  
* Include a Dashboard link for authenticated users.  
* Include a Logout option.  
* The navbar should be responsive and provide a mobile-friendly navigation menu.

### **2\. Footer Requirements**

Create a professional footer containing:

* CaterPro logo and a short description.  
* Quick navigation links.  
* Links to important pages such as About Us, Contact, and Services.  
* Contact information and social media links.  
* Copyright information.  
* A newsletter subscription section (UI requirement only).

### **3\. Main Layout & Pages**

Create the following pages:

1. Home Page  
2. All Catering Packages Page  
3. Catering Package Details Page  
4. About Us Page  
5. Contact Us Page  
6. Login Page  
7. Register Page  
8. Booking/Quotation Details Page  
9. Customer Dashboard  
10. Catering Manager Dashboard  
11. Admin Dashboard  
12. Not Found Page

Ensure that private pages are accessible only to authenticated users with the appropriate roles.

---

## **Authentication System**

Implement authentication using BetterAuth with the MongoDB adapter.

### **1\. Registration**

* Users should be able to register using their name, email, password, and profile information.  
* Validate all required fields.  
* Email addresses must be unique.  
* Implement appropriate password validation.  
* Implement Google social Sign Up.  
* Newly registered users should receive the default **Customer** role.  
* Catering Manager accounts must be created through the Admin's authorization or approval process. Users must not be able to assign themselves the Catering Manager or Admin role.  
* Show appropriate success and error messages.

### **2\. Login**

* Users should be able to log in using their registered email and password.  
* Implement Google social login.  
* Display meaningful error messages for invalid credentials.  
* Maintain authenticated sessions after page reloads.  
* Implement secure logout functionality.

### **3\. Authentication & Authorization**

* Implement role-based access control (RBAC).  
* Admin, Catering Manager, and Customer must have different access permissions.  
* Unauthorized users must not be able to access protected routes or APIs.  
* Protect backend APIs using appropriate authentication and authorization middleware.

---

## **Home Page**

Create a professional and visually appealing landing page for CaterPro.

### **1\. Hero Section**

* Include an attractive banner related to catering and event services.  
* Add a meaningful heading and description explaining the platform.  
* Include a prominent CTA button such as "Explore Catering Services".  
* Add a secondary CTA such as "Become a Catering Partner".  
* Implement a visually appealing layout with suitable images.

### **Featured Catering Packages (Dynamic Section)**

* Display featured catering packages from the database.  
* Each package card should include:  
  * Package image.  
  * Package name.  
  * Short description.  
  * Price per person.  
  * Minimum guest requirement.  
  * Catering category.  
  * View Details button.  
* The data must be loaded dynamically from the backend.  
* Display a loading state while fetching data.  
* Display an appropriate empty state if no packages are available.  
* Include a button to navigate to the All Catering Packages page.

### **3\. How CaterPro Works**

Explain the platform's booking process in three or four steps:

* Explore catering packages.  
* Submit your event requirements.  
* Confirm your quotation.  
* Enjoy your event.

Use icons, illustrations, or simple animations.

### **4\. Additional Home Page Sections**

**Section 1: Popular Catering Categories**

Display different catering categories, such as:

* Wedding Catering  
* Corporate Catering  
* Birthday Party Catering  
* Outdoor Event Catering  
* Family Gathering Catering

Category information should be displayed using visually consistent cards.

**Section 2: Why Choose CaterPro?**

Highlight the platform's benefits:

* Verified Catering Partners.  
* Flexible Catering Packages.  
* Transparent Pricing.  
* Easy Booking Management.  
* Secure Online Payments.

### **5\. Additional Requirements**

* Display customer testimonials dynamically if available.  
* Include a CTA section encouraging catering businesses to join the platform.  
* Implement animations using Framer Motion or Motion.  
* Add smooth scrolling and appropriate hover interactions.  
* Maintain consistent design throughout the homepage.

---

## All Catering Packages Page

**Route:** /packages

This page will display all available catering packages published by Catering Managers.

Requirements:

* Display packages in a responsive grid layout.  
* Each package card should include:  
  * Package image.  
  * Package name.  
  * Short description.  
  * Catering category.  
  * Price per person.  
  * Minimum guest requirement.  
  * View Details button.

**Search, Filtering, and Sorting:**

* Search packages by package name.  
* Filter packages by catering category.  
* Filter packages by price range.  
* Sort packages by price (Low to High).  
* Sort packages by price (High to Low).  
* Display the total number of available packages.  
* Implement pagination if necessary.  
* Allow users to clear their applied filters.

## Catering Package Details Page

**Route:** /packages/\[id\]

When a user selects a package, display its complete information.

Requirements:

* Package name and description.  
* Package images.  
* Catering category.  
* Price per person.  
* Minimum guest requirement.  
* Complete list of included menu items.  
* Each menu item should display its name, description, category, and image (if available).  
* Additional package information.  
* Catering Manager/business information.  
* Book This Package button.

Customers should be able to understand exactly what food items are included before submitting a booking request.

---

## **Dashboard Layout**

The dashboard must have a responsive sidebar, header, profile section, and main content area.

Each stakeholder should have a separate dashboard with role-specific navigation and permissions.

### **1\. Customer Dashboard**

**Dashboard Route:** /dashboard/customer

Customers should be able to manage their catering bookings and account information.

#### **A. Dashboard Overview**

Display the following information:

* Total Bookings.  
* Pending Requests.  
* Confirmed Bookings.  
* Completed Events.  
* Total Amount Paid.

Include a recent booking section with booking information and current statuses.

### **B. Explore Catering Packages**

**Route:** /dashboard/customer/packages

* Display available catering packages.  
* Allow customers to explore package details.  
* Customers can navigate to the package details page and submit a booking request.

### **C. My Bookings**

**Route:** /dashboard/customer/bookings

* Display all bookings submitted by the logged-in customer.  
* Show package name, event date, guest count, total amount, payment status, and booking status.  
* Allow customers to view individual booking details.  
* Customers can cancel pending booking requests.  
* Customers can track the progress of confirmed bookings.  
* Customers can make the full payment after the catering service has been completed.  
* Customers can view their payment history.

### **D. Booking Details**

**Route:** /dashboard/customer/bookings/\[id\]

Display:

* Catering package information.  
* Included menu items.  
* Event date and location.  
* Number of guests.  
* Special instructions.  
* Package price per person.  
* Total booking amount.  
* Booking status.  
* Payment information.

Customers should be able to:

* View their booking details.  
* Track booking and event progress.  
* Cancel a booking request while it is pending.  
* Make the full payment only after the Catering Manager marks the event as Completed.

**Total Amount Calculation:**

The total booking amount should be calculated using the package's fixed price per person and the customer's guest count.

For example:

Package Price: 500 BDT per person

Number of Guests: 100

Total Amount: 500 × 100 \= 50,000 BDT.

The frontend must not be allowed to manipulate the final booking amount.

#### **E. Profile Management**

**Route:** /dashboard/customer/profile

* Display customer profile information.  
* Allow customers to update their name, profile image, and contact information.  
* Allow customers to update their basic account information.

---

### **2\. Catering Manager Dashboard**

**Dashboard Route:** /dashboard/manager

Catering Managers are responsible for managing their catering business, packages, customer requests, and confirmed events.

#### **A. Dashboard Overview**

Under Dashboard Overview, display:

* Total Catering Packages.  
* Total Booking Requests.  
* Confirmed Bookings.  
* Completed Events.  
* Total Revenue.  
* Completed Events Awaiting Payment.

Under the Payment & Revenue Overview, distinguish between:

* Total Revenue Received.  
* Successful Transactions.

### **B. Manage Catering Packages**

**Route:** /dashboard/manager/packages

Catering Managers should be able to perform CRUD operations on their catering packages.

**Create Package:**

Managers should be able to create a complete catering package with the following information:

* Package Name.  
* Package Description.  
* Catering Category.  
* Package Image.  
* Price Per Person.  
* Minimum Guest Count.  
* Included Menu Items.  
* Additional Information.

**Menu Creation Inside Package:**

* Managers must create menu items while creating or editing a catering package.  
* Each package should contain its own list of food items.  
* Each menu item should contain:  
  * Item Name.  
  * Item Image (optional).  
  * Short Description.  
  * Food Category (e.g., Main Course, Appetizer, Dessert, Beverage).  
* Managers should be able to add multiple menu items to a package.  
* Managers should be able to edit or remove individual menu items within a package.  
* Menu items must be saved as part of the corresponding catering package.  
* There will be no separate Menu Management page or menu route.

**Read Package:**

* Display all packages created by the logged-in manager.  
* Show package information and availability status.  
* Allow managers to view the complete menu included in each package.

**Update Package:**

* Allow managers to edit package information.  
* Allow managers to update pricing, images, and menu items.  
* Allow managers to add or remove menu items from existing packages.

**Delete Package:**

* Allow managers to delete their own packages.  
* Packages associated with existing bookings must not be deleted in a way that affects historical booking records.

### **C. Manage Booking Requests**

**Route:** /dashboard/manager/bookings

* Display booking requests submitted by customers.  
* Show customer name, event type, event date, location, guest count, selected package, and total booking amount.  
* Allow managers to view complete booking details.  
* Managers can accept or reject booking requests based on availability.  
* Managers should be able to view the package selected by the customer, including its fixed price and included menu items.  
* Managers should not be able to change the package price for an individual booking.  
* Managers should not be able to send quotations or negotiate prices with customers.

### **D. Manage Confirmed Events**

**Route:** /dashboard/manager/events

* Display all confirmed catering bookings.  
* Show upcoming, ongoing, and completed events.  
* Display customer information, event location, date, guest count, selected package, and total booking amount.  
* Allow managers to update event progress.

Implement the following event status workflow:

1. Confirmed – Catering Manager has accepted the booking request.  
2. Preparation – Catering Manager has started preparing for the event.  
3. In Progress – Catering service is currently being provided.  
4. Completed – Catering service has been successfully delivered.

After successfully completing the event, the manager must mark the booking as Completed. This will enable the customer to make the full payment.

Managers must not be able to mark a booking as Paid manually. Payment status must be updated only after successful backend payment verification.

### **E. Payment & Revenue Overview**

**Route:** /dashboard/manager/payments

* Display payment records related to the manager's bookings.  
* Show customer name, payment amount, payment method, and transaction status.  
* Display total received revenue and pending payments.  
* Display completed bookings awaiting customer payment.  
* Allow managers to view individual transaction details.

After successfully completing the event, the manager must mark the booking as Completed. This will enable the customer to make the full payment.

Managers must not be able to mark a booking as Paid manually. Payment status must be updated only after successful backend payment verification.

### **F. Profile Management**

**Route:** /dashboard/manager/profile

* Display business information and manager profile details.  
* Allow managers to update business name, description, contact number, address, and business image.  
* Allow managers to update their personal profile information.

---

### **3\. Admin Dashboard**

**Dashboard Route:** /dashboard/admin

The Admin has complete control over the platform and can manage users, catering businesses, service categories, and platform activities.

#### **A. Dashboard Overview**

Display the following statistics:

* Total Registered Customers.  
* Total Catering Managers.  
* Total Catering Packages.  
* Total Bookings.  
* Total Completed Events.  
* Total Revenue Received.

#### **B. Manage Catering Managers**

**Route:** /dashboard/admin/managers

Admin should be able to:

* View all registered catering managers.  
* Add or authorize a catering manager.  
* View manager details.  
* Activate or deactivate manager accounts.  
* View the packages and bookings associated with each manager.

#### **C. Manage Customers**

**Route:** /dashboard/admin/customers

Admin should be able to:

* View all registered customers.  
* Change the role of the customers to Admin or Manager.  
* Search customers by name or email.  
* View individual customer information.

### **D. Manage Catering Packages**

**Route:** /dashboard/admin/packages

Admin should be able to:

* View all catering packages across the platform.  
* Search and filter packages.  
* View complete package details, including included menu items.  
* Update package information if necessary.  
* Remove inappropriate or misleading packages.  
* Manage package visibility.

#### **E. Manage Catering Categories**

**Route:** /dashboard/admin/categories

Admin should be able to perform CRUD operations on catering categories.

Examples:

* Wedding Catering.  
* Corporate Catering.  
* Birthday Catering.  
* Outdoor Catering.  
* Family Event Catering.

Each category should have a name, description, and relevant image or icon.

#### **F. Manage All Bookings**

**Route:** /dashboard/admin/bookings

* View all bookings across the platform.  
* Search bookings by customer name.  
* Filter bookings by manager, event date, payment status, and booking status.  
* View complete booking details.  
* Payment statuses.  
* Handle reported booking issues.  
* Manage inappropriate or fraudulent booking activities.

#### **G. Manage Transactions**

**Route:** /dashboard/admin/transactions

* View all payment transactions.  
* Display customer information, catering manager, amount, payment method, and transaction status.  
* View successful, pending, failed, and refunded transactions.  
* Monitor total platform revenue.  
* View individual transaction details.  
* Identify completed bookings with pending customer payments.

---

## **Payment Integration**

Integrate **SSLCommerz or Stripe** to handle online payments.

CaterPro will follow a **Pay After Service Completion** payment model. Customers will pay the full quoted amount only after the catering service has been successfully delivered.

### **Payment Workflow**

1. The Catering Manager creates a catering package with a fixed price per person.  
2. A customer selects a package and submits a booking request with event details and guest count.  
3. The backend calculates the total booking amount using the package price and guest count.  
4. The Catering Manager reviews and accepts or rejects the booking request.  
5. Once accepted, the booking becomes Confirmed without requiring payment.  
6. The Catering Manager prepares and delivers the catering service.  
7. After completing the event, the manager updates the booking status to Completed.  
8. Once the booking is marked Completed, the customer receives access to the payment option.  
9. The customer pays the full booking amount through the payment gateway.  
10. The backend validates the payment response.  
11. After successful verification, the payment status is updated to Paid.

### **Payment Requirements**

* Each catering package must have a fixed price per person.  
* Customers must pay the full booking amount in a single transaction.  
* No quotation, negotiation, advance payment, or partial payment system should be implemented.  
* The total booking amount must be calculated automatically using the package price and guest count.  
* Payment must only be available after the booking status becomes Completed.  
* Store transaction information in the database.  
* Generate a unique transaction ID for every payment.  
* Maintain payment statuses such as Pending, Paid, Failed, and Refunded.  
* Prevent duplicate payment processing for the same booking.  
* Verify payment responses on the backend.  
* Only update payment status after successful server-side verification.  
* Display payment history in customer and manager dashboards.  
* Admin should be able to monitor all transactions.  
* A completed booking with an unpaid balance should remain identifiable as Awaiting Payment.

**Important Security Requirements:**

* Customers must not be able to manipulate the package price or total booking amount from the frontend.  
* The backend must retrieve the package price from the database and calculate the total amount.  
* Customers must not be able to initiate payment for bookings that are not completed.  
* Managers must not be able to manually mark bookings as Paid.  
* Payment status must only be updated after successful payment verification.  
* Prevent multiple successful payments against the same booking.

---

## **AI Integration (Mandatory)**

Integrate an AI-powered feature that adds practical value to CaterPro.

### **AI Catering Assistant**

Create an AI-powered chatbot named **CaterPro Assistant**.

The assistant should help customers understand catering packages and make suitable choices for their events.

**Required Features:**

* Customers can describe their event type, estimated guest count, budget, and food preferences.  
* The AI assistant should suggest suitable catering packages based on the available platform data.  
* It should help customers understand package contents and pricing.  
* It can suggest suitable menu combinations based on customer preferences.  
* It can answer frequently asked questions about booking and payment procedures.  
* It should provide relevant information about the platform's services.

**Example:**

A customer asks:

"I am organizing a birthday party for 80 guests. My budget is 40,000 BDT. Can you suggest a suitable catering package?"

The AI assistant should analyze the customer's requirements and recommend suitable packages from the available platform data.

**AI Requirements:**

* Integrate Gemini API or another suitable AI provider.  
* AI API keys must remain secure on the backend.  
* AI responses should be based on actual available package information whenever making package recommendations.  
* The assistant must not invent package prices or availability.  
* Provide a conversational chat interface on the frontend.  
* Display loading indicators while generating responses.  
* Handle API errors gracefully.

---

## **Additional Requirements**

### **1\. Loading Page**

* Implement a loading spinner or skeleton loader while fetching data.  
* Display loading states during authentication and form submissions.  
* Avoid showing blank pages while data is loading.  
* Provide suitable loading feedback during payment processing.

### **2\. Error Page**

* Create a custom 404 Not Found page.  
* Create a meaningful unauthorized access page.  
* Display user-friendly error messages when API requests fail.  
* Handle unexpected server errors gracefully.  
* Provide a button to return to the homepage.

### **3\. Form Validation**

* Validate all forms on both frontend and backend.  
* Display meaningful validation messages.  
* Prevent invalid or incomplete booking submissions.  
* Validate event dates and guest counts.  
* Ensure that prices and payment amounts cannot be manipulated through frontend requests.

### **4\. Notifications**

* Display toast notifications for successful and failed operations.  
* Notify customers when their booking requests are accepted or rejected.  
* Notify customers when a quotation is submitted.  
* Notify customers when payment is successful.  
* Display booking status updates in the dashboard.

### **5\. Responsive Design**

* The website must work on mobile, tablet, and desktop devices.  
* Dashboard tables should remain usable on smaller screens.  
* Forms, cards, charts, and navigation should adapt to different screen sizes.

---

## **UI Design Requirements**

* Create a unique visual identity for CaterPro.  
* Use a professional color palette suitable for a catering and food service platform.  
* Maintain consistent typography and spacing.  
* Use the same button styles throughout the website.  
* Ensure the navbar logo and headings maintain consistent styles.  
* Use grid layouts with equal image dimensions.  
* Keep all cards equal in height and width, especially package and menu cards.  
* Use high-quality images relevant to catering, food, and events.  
* Avoid excessive gradients, unnecessary animations, and cluttered layouts.  
* Use consistent border radius, shadows, and spacing.  
* Make all pages responsive.  
* Use the new X logo instead of the old Twitter bird.  
* Provide appropriate hover effects and interaction feedback.

### **Dashboard UI Requirements**

* Responsive dashboard sidebar and navigation.  
* Consistent color theme across all dashboards.  
* Full-width dashboard layout.  
* Charts and graphs for data visualization.  
* User profile section.  
* Consistent table and card designs.  
* Search and filter sections where applicable.  
* Proper empty states and loading states.  
* Confirmation dialogs for important actions, such as deleting packages or cancelling bookings.

**Design Resources:**

* [https\://uiverse.io/](https://uiverse.io/)  
* [https\://devmeetsdevs.com/](https://devmeetsdevs.com/)  
* [https\://bootcamp.uxdesign.cc/free-images-and-resources-collection-for-website-c77f2fc46ce5](https://bootcamp.uxdesign.cc/free-images-and-resources-collection-for-website-c77f2fc46ce5)  
* [https\://themeforest.net/](https://themeforest.net/)  
* [https\://codecanyon.net/](https://codecanyon.net/)

---

## **Challenge Requirements**

### **Challenge 1: Advanced Search, Filtering, and Sorting**

Implement advanced search functionality on the **All Catering Packages page**.

Requirements:

* Search packages by name.  
* Filter packages by catering category.  
* Filter packages by price range.  
* Sort packages by price (Low to High and High to Low).  
* Implement pagination.  
* Search, filtering, sorting, and pagination should work through backend API queries rather than only filtering already-loaded frontend data.

### **Challenge 2: JWT Token Verification and Role-Based Authorization**

Implement secure JWT-based authentication and authorization.

Requirements:

* Generate and maintain authentication tokens using BetterAuth.  
* Send the appropriate token with protected API requests.  
* Verify JWT tokens on the Express backend using a secure verification method compatible with BetterAuth.  
* Implement middleware to verify authenticated users.  
* Implement role-based middleware for Admin, Catering Manager, and Customer.  
* Prevent users from accessing resources belonging to other users or managers.  
* Ensure protected APIs cannot be accessed by modifying frontend routes or request payloads.

**Documentation Reference:**

[https\://www\.better-auth.com/docs/plugins/jwt](https://www.better-auth.com/docs/plugins/jwt)

### **Challenge 3: Advanced Booking Analytics and Aggregation**

Use MongoDB aggregation pipelines to generate dashboard statistics.

Requirements:

* Calculate total bookings for each catering manager.  
* Calculate monthly revenue.  
* Calculate the distribution of booking statuses.  
* Display the most popular catering packages.  
* Generate platform-wide statistics for the Admin dashboard.  
* Display completed bookings awaiting payment.  
* Use aggregation pipelines on the backend rather than performing all calculations on the frontend.

---

## **Tech Stack**

### **Frontend**

* Next.js (App Router).  
* HeroUI / DaisyUI / ShadCN UI.  
* TypeScript / JavaScript.  
* Tailwind CSS.  
* Framer Motion / Motion.

### **Authentication & Authorization**

* BetterAuth.  
* MongoDB Adapter.  
* JWT with Role-Based Authentication.

### **Backend**

* Express.js.  
* MongoDB.  
* TypeScript (if you have enough knowledge) / JavaScript.

### **Payment Method**

* SSLCommerz / Stripe.

### **AI Integration**

* Gemini API / Any suitable AI API.

---

## **What to Submit**

**Admin Email:**

**Admin Password:**

**Live Site Link:**

**Github Repository (Server):**

**Github Repository (Client):**

---

## **Optional Requirement Guidelines**

1. **PDF Quotation Generation:** Allow customers to download their approved catering quotations as PDF documents.  
2. **Email Notifications:** Send email notifications when a booking request is submitted, a quotation is received, or a payment is completed.  
3. **Wishlist:** Allow customers to save their favorite catering packages and access them later.  
4. **Event Calendar:** Provide catering managers with a calendar displaying upcoming confirmed events and their schedules.

   