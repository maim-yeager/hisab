const { test, before, after, beforeEach } = require("node:test");
const fs = require("node:fs");
const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");

const PROJECT_ID = process.env.GCP_PROJECT || "demo-no-project";
let testEnv;

const serverTs = () => new Date(Date.now() - 1000);

function validProductPayload(uid, overrides = {}) {
  return {
    shopId: "default_shop",
    localId: 1,
    name: "Samsung 25W Adapter",
    productType: "ACCESSORY",
    section: "Chargers",
    category: "Fast Charger",
    subcategory: "Type-C",
    brand: "Samsung",
    model: "EP-TA800",
    ram: "",
    storage: "",
    color: "Black",
    buyPrice: 90000,
    defaultSellPrice: 125000,
    stockQuantity: 10,
    minStockThreshold: 2,
    barcode: "8806090975387",
    productCode: "PRD-1001",
    powerBankCapacity: "",
    inputSpec: "100-240V",
    outputSpec: "25W PD",
    chargingWattage: "25W",
    batteryCode: "",
    warranty: "6 Months",
    supplierName: "Dhaka Telecom",
    description: "Original Super Fast Charger",
    notes: "",
    totalPurchasedQty: 10,
    soldQuantity: 0,
    archived: false,
    deleted: false,
    updatedByUid: uid,
    updatedBy: `${uid}@mobileshop.bd`,
    updatedAt: serverTs(),
    ...overrides,
  };
}

function validRepairPayload(uid, overrides = {}) {
  return {
    shopId: "default_shop",
    jobId: "REP-10001",
    customerName: "Rahim Uddin",
    customerPhone: "01711223344",
    deviceName: "Redmi Note 12",
    imeiOrSerial: "865432109876543",
    problemDescription: "Display touch broken",
    technicianName: "Karim",
    estimatedCost: 250000,
    finalCost: 250000,
    advancePaid: 50000,
    dueAmount: 200000,
    status: "RECEIVED",
    receivedDate: 1730000000000,
    deliveryDate: 0,
    notes: "",
    updatedByUid: uid,
    updatedAt: serverTs(),
    ...overrides,
  };
}

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: fs.readFileSync("firestore.rules", "utf8"),
      host: "127.0.0.1",
      port: 8085,
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

test("1. Unauthenticated access is denied across collections", async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  await assertFails(unauthDb.collection("products").doc("prod_1").get());
  await assertFails(
    unauthDb.collection("products").where("shopId", "==", "default_shop").get()
  );
  await assertFails(
    unauthDb.collection("products").doc("prod_1").set(validProductPayload("anon"))
  );
  await assertFails(unauthDb.collection("users").doc("alice").get());
});

test("2. User profile PII isolation and bootstrapped admin role protection", async () => {
  const aliceDb = testEnv
    .authenticatedContext("alice", { email: "alice@shop.com", email_verified: true })
    .firestore();
  const bobDb = testEnv
    .authenticatedContext("bob", { email: "bob@shop.com", email_verified: true })
    .firestore();
  const ownerDb = testEnv
    .authenticatedContext("ownerUid", {
      email: "rashedbp2024@gmail.com",
      email_verified: true,
    })
    .firestore();
  const unverifiedOwnerDb = testEnv
    .authenticatedContext("spoofUid", {
      email: "rashedbp2024@gmail.com",
      email_verified: false,
    })
    .firestore();

  // Alice creates her own staff profile
  await assertSucceeds(
    aliceDb.collection("users").doc("alice").set({
      uid: "alice",
      displayName: "Alice Staff",
      email: "alice@shop.com",
      role: "staff",
      shopId: "default_shop",
      lastActive: serverTs(),
    })
  );

  // Alice can read her own profile, Bob cannot read Alice's profile
  await assertSucceeds(aliceDb.collection("users").doc("alice").get());
  await assertFails(bobDb.collection("users").doc("alice").get());

  // Non-owner cannot self-assign admin on create or update
  await assertFails(
    bobDb.collection("users").doc("bob").set({
      uid: "bob",
      displayName: "Bob",
      email: "bob@shop.com",
      role: "admin",
      shopId: "default_shop",
      lastActive: serverTs(),
    })
  );
  await assertFails(
    aliceDb.collection("users").doc("alice").update({
      role: "admin",
      lastActive: serverTs(),
    })
  );

  // Allowed profile update (displayName, email, lastActive only) succeeds
  await assertSucceeds(
    aliceDb.collection("users").doc("alice").update({
      displayName: "Alice Updated",
      email: "alice@shop.com",
      lastActive: serverTs(),
    })
  );

  // Verified bootstrapped owner can create admin profile; unverified spoof cannot
  await assertSucceeds(
    ownerDb.collection("users").doc("ownerUid").set({
      uid: "ownerUid",
      displayName: "Shop Owner",
      email: "rashedbp2024@gmail.com",
      role: "admin",
      shopId: "default_shop",
      lastActive: serverTs(),
    })
  );
  await assertFails(
    unverifiedOwnerDb.collection("users").doc("spoofUid").set({
      uid: "spoofUid",
      displayName: "Spoof Owner",
      email: "rashedbp2024@gmail.com",
      role: "admin",
      shopId: "default_shop",
      lastActive: serverTs(),
    })
  );
});

test("3. Multi-device product sync, query alignment, and ghost-field rejection", async () => {
  const mobile1Db = testEnv
    .authenticatedContext("mobile1_uid", { email: "staff1@shop.com", email_verified: true })
    .firestore();
  const mobile2Db = testEnv
    .authenticatedContext("mobile2_uid", { email: "staff2@shop.com", email_verified: true })
    .firestore();

  // Mobile 1 adds a product
  await assertSucceeds(
    mobile1Db
      .collection("products")
      .doc("8806090975387")
      .set(validProductPayload("mobile1_uid"))
  );

  // Mobile 2 queries shared shop products with shopId filter -> succeeds
  const snap = await assertSucceeds(
    mobile2Db.collection("products").where("shopId", "==", "default_shop").get()
  );
  if (snap.docs.length !== 1) {
    throw new Error(`Expected 1 synced product on Mobile 2, got ${snap.docs.length}`);
  }

  // Unfiltered collection list without shopId constraint fails
  await assertFails(mobile2Db.collection("products").get());

  // Wrong shopId write fails
  await assertFails(
    mobile1Db
      .collection("products")
      .doc("bad_shop_prod")
      .set(validProductPayload("mobile1_uid", { shopId: "other_shop" }))
  );

  // Mobile 2 updates stock after a sale
  await assertSucceeds(
    mobile2Db
      .collection("products")
      .doc("8806090975387")
      .set(
        validProductPayload("mobile2_uid", {
          stockQuantity: 9,
          soldQuantity: 1,
        })
      )
  );

  // Ghost field injection fails
  await assertFails(
    mobile2Db
      .collection("products")
      .doc("8806090975387")
      .set({
        ...validProductPayload("mobile2_uid"),
        injectedGhostField: true,
      })
  );
});

test("4. Sales are append-only across devices and Repairs enforce terminal state lock", async () => {
  const mobile1Db = testEnv
    .authenticatedContext("mobile1_uid", { email: "staff1@shop.com", email_verified: true })
    .firestore();
  const mobile2Db = testEnv
    .authenticatedContext("mobile2_uid", { email: "staff2@shop.com", email_verified: true })
    .firestore();

  // Mobile 1 records a sale invoice
  const salePayload = {
    shopId: "default_shop",
    invoiceNumber: "INV-261030-1234",
    saleDate: 1730000100000,
    customerId: "1",
    customerName: "Tanvir Ahmed",
    customerPhone: "01811223344",
    subtotal: 125000,
    discount: 5000,
    grandTotal: 120000,
    paidAmount: 100000,
    dueAmount: 20000,
    changeAmount: 0,
    totalCost: 90000,
    grossProfit: 30000,
    paymentMethod: "CASH",
    status: "PARTIAL",
    itemsSummary: "Samsung 25W Adapter (1)",
    items: [
      {
        itemName: "Samsung 25W Adapter",
        itemType: "PRODUCT",
        quantity: 1,
        costPrice: 90000,
        sellingPrice: 125000,
        batteryCode: "",
        imeiNumber: "",
        powerBankCapacity: "",
      },
    ],
    soldBy: "Staff 1",
    soldByEmail: "staff1@shop.com",
    soldByUid: "mobile1_uid",
    notes: "",
    createdAt: serverTs(),
  };

  await assertSucceeds(
    mobile1Db.collection("sales").doc("INV-261030-1234").set(salePayload)
  );

  // Mobile 2 reads the sale
  const salesSnap = await assertSucceeds(
    mobile2Db.collection("sales").where("shopId", "==", "default_shop").get()
  );
  if (salesSnap.docs.length !== 1) {
    throw new Error("Expected Mobile 2 to see Mobile 1 sale");
  }

  // Sales cannot be mutated via update; unauthenticated delete fails; authenticated shop reset delete succeeds
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  await assertFails(
    mobile2Db
      .collection("sales")
      .doc("INV-261030-1234")
      .update({ grandTotal: 1000 })
  );
  await assertFails(
    unauthDb.collection("sales").doc("INV-261030-1234").delete()
  );
  await assertSucceeds(
    mobile1Db.collection("sales").doc("INV-261030-1234").delete()
  );

  // Mobile 1 creates repair job; Mobile 2 marks DELIVERED; further edits fail
  await assertSucceeds(
    mobile1Db.collection("repairs").doc("REP-10001").set(validRepairPayload("mobile1_uid"))
  );
  await assertSucceeds(
    mobile2Db
      .collection("repairs")
      .doc("REP-10001")
      .set(
        validRepairPayload("mobile2_uid", {
          status: "DELIVERED",
          dueAmount: 0,
          deliveryDate: 1730005000000,
        })
      )
  );
  await assertFails(
    mobile1Db
      .collection("repairs")
      .doc("REP-10001")
      .set(validRepairPayload("mobile1_uid", { status: "REPAIRING" }))
  );
});

test("5. Remaining shared shop collections sync cleanly across devices", async () => {
  const mobile1Db = testEnv
    .authenticatedContext("mobile1_uid", { email: "staff1@shop.com", email_verified: true })
    .firestore();
  const mobile2Db = testEnv
    .authenticatedContext("mobile2_uid", { email: "staff2@shop.com", email_verified: true })
    .firestore();

  // Shop profile (initial create + dashboard Tk reset update + negative offset rejection)
  await assertSucceeds(
    mobile1Db.collection("shop_profiles").doc("default_shop").set({
      shopId: "default_shop",
      shopName: "Bismillah Telecom",
      phone: "01700112233",
      address: "Mirpur 10, Dhaka",
      email: "info@bismillahtelecom.bd",
      invoiceFooterNotes: "3 days replacement warranty",
      updatedByUid: "mobile1_uid",
      updatedBy: "staff1@shop.com",
      updatedAt: serverTs(),
    })
  );
  await assertSucceeds(
    mobile2Db.collection("shop_profiles").doc("default_shop").set({
      shopId: "default_shop",
      shopName: "Bismillah Telecom",
      phone: "01700112233",
      address: "Mirpur 10, Dhaka",
      email: "info@bismillahtelecom.bd",
      invoiceFooterNotes: "3 days replacement warranty",
      dashboardResetAt: 1730009000000,
      resetStockInvestmentOffset: 450000,
      resetPurchaseInvestmentOffset: 450000,
      updatedByUid: "mobile2_uid",
      updatedBy: "staff2@shop.com",
      updatedAt: serverTs(),
    })
  );
  await assertFails(
    mobile2Db.collection("shop_profiles").doc("default_shop").set({
      shopId: "default_shop",
      shopName: "Bismillah Telecom",
      phone: "01700112233",
      address: "Mirpur 10, Dhaka",
      email: "info@bismillahtelecom.bd",
      invoiceFooterNotes: "3 days replacement warranty",
      dashboardResetAt: -1,
      resetStockInvestmentOffset: 0,
      resetPurchaseInvestmentOffset: 0,
      updatedByUid: "mobile2_uid",
      updatedBy: "staff2@shop.com",
      updatedAt: serverTs(),
    })
  );
  await assertSucceeds(mobile2Db.collection("shop_profiles").doc("default_shop").get());

  // Category, Section, BatteryUnit, Customer, Expense, Supplier, Service
  await assertSucceeds(
    mobile1Db.collection("categories").doc("cat_a1b2c3d4e5f6").set({
      shopId: "default_shop",
      name: "চার্জার",
      sectionName: "Accessories",
      subcategories: "20W, 25W",
      deleted: false,
      updatedByUid: "mobile1_uid",
      updatedAt: serverTs(),
    })
  );
  await assertSucceeds(
    mobile1Db.collection("sections").doc("sec_accessories").set({
      shopId: "default_shop",
      name: "Accessories",
      orderIndex: 0,
      updatedByUid: "mobile1_uid",
      updatedAt: serverTs(),
    })
  );
  await assertSucceeds(
    mobile1Db.collection("battery_units").doc("BAT-9001").set({
      shopId: "default_shop",
      batteryCode: "BAT-9001",
      batteryName: "BN57 Redmi Battery",
      brand: "Xiaomi",
      model: "Redmi 9",
      batteryType: "Li-Po",
      capacity: "5020mAh",
      buyPrice: 65000,
      sellingPrice: 95000,
      status: "IN_STOCK",
      purchaseDate: 1730000000000,
      warranty: "6 Months",
      supplierName: "parts house",
      notes: "",
      soldInvoiceNumber: "",
      soldCustomerName: "",
      soldCustomerPhone: "",
      soldDate: 0,
      soldPrice: 0,
      soldBy: "",
      profit: 0,
      updatedByUid: "mobile1_uid",
      updatedAt: serverTs(),
    })
  );
  await assertSucceeds(
    mobile1Db.collection("customers").doc("01811223344").set({
      shopId: "default_shop",
      name: "Tanvir Ahmed",
      phone: "01811223344",
      address: "Uttara",
      notes: "",
      currentDue: 20000,
      totalPurchase: 120000,
      totalPaid: 100000,
      lastPurchaseDate: 1730000100000,
      updatedByUid: "mobile1_uid",
      updatedAt: serverTs(),
    })
  );
  await assertSucceeds(
    mobile1Db.collection("expenses").doc("exp_1_1730000000000").set({
      shopId: "default_shop",
      localId: 1,
      category: "ELECTRICITY",
      amount: 150000,
      date: 1730000000000,
      note: "Shop bill",
      createdBy: "staff1@shop.com",
      createdByUid: "mobile1_uid",
      updatedAt: serverTs(),
    })
  );
  await assertSucceeds(
    mobile1Db.collection("suppliers").doc("sup_01911223344").set({
      shopId: "default_shop",
      name: "Karim Traders",
      company: "Karim Telecom",
      phone: "01911223344",
      address: "Motaleb Plaza",
      notes: "",
      totalPurchased: 500000,
      totalPaid: 400000,
      currentDue: 100000,
      updatedByUid: "mobile1_uid",
      updatedAt: serverTs(),
    })
  );
  await assertSucceeds(
    mobile1Db.collection("services").doc("srv_flashing").set({
      shopId: "default_shop",
      name: "Software Flashing",
      description: "FRP & Official ROM",
      unitPrice: 50000,
      unitCost: 0,
      category: "Software",
      deleted: false,
      updatedByUid: "mobile1_uid",
      updatedAt: serverTs(),
    })
  );

  // Mobile 2 reads all of them
  for (const col of [
    "categories",
    "sections",
    "battery_units",
    "customers",
    "expenses",
    "suppliers",
    "services",
  ]) {
    const res = await assertSucceeds(
      mobile2Db.collection(col).where("shopId", "==", "default_shop").get()
    );
    if (res.docs.length !== 1) {
      throw new Error(`Expected 1 doc in ${col} on Mobile 2, got ${res.docs.length}`);
    }
  }
});
