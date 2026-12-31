import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useChemicals } from "@/hooks/queries/use-chemicals";
import { useEquipment, type Equipment } from "@/hooks/queries/use-equipment";
import type { BookingItem } from "@/hooks/queries/use-bookings";
import { getChemicalBookingBlockReason } from "@/lib/chemical-booking-availability";

interface ItemsSelectorProps {
  items: BookingItem[];
  onChange: (items: BookingItem[]) => void;
  onInvalidItemKeysChange: (keys: string[]) => void;
  invalidItemKeys: string[];
}

export function bookingItemKey(
  item: Pick<BookingItem, "chemicalId" | "equipmentId">,
) {
  return item.chemicalId
    ? `chemical:${item.chemicalId}`
    : `equipment:${item.equipmentId ?? ""}`;
}

function quantitySchema(available: number, unit: string) {
  return z.coerce
    .number()
    .positive("Quantity must be greater than zero.")
    .max(
      available,
      `Cannot exceed available stock (${available.toLocaleString()} ${unit})`,
    );
}

function EquipmentOption({ equipment }: { equipment: Equipment }) {
  return (
    <>
      {equipment.name} · {equipment.category || "Uncategorised"} ·{" "}
      {Number(equipment.currentQuantity).toLocaleString()} {equipment.unit}
    </>
  );
}

function chemicalBlockMessage(item: BookingItem): string {
  if (!item.chemicalId) return "";
  if (!item.chemical) return "Chemical is no longer available — remove from request";
  switch (getChemicalBookingBlockReason(item.chemical)) {
    case "expired":
      return "Already expired — remove from request";
    case "expiring_soon":
      return "Expires within 30 days — remove from request";
    case "out_of_stock":
      return "Chemical is out of stock — remove from request";
    default:
      return "";
  }
}

export function ItemsSelector({
  items,
  onChange,
  onInvalidItemKeysChange,
  invalidItemKeys,
}: ItemsSelectorProps) {
  const [tab, setTab] = useState("chemicals");
  const [chemicalId, setChemicalId] = useState("");
  const [equipmentId, setEquipmentId] = useState("");
  const [chemicalSearch, setChemicalSearch] = useState("");
  const [equipmentSearch, setEquipmentSearch] = useState("");
  const [quantity, setQuantity] = useState("");
  const [message, setMessage] = useState("");
  const [quantityError, setQuantityError] = useState("");
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const chemicalsQuery = useChemicals({
    page: 1,
    limit: 100,
    includeInactive: false,
  });
  const equipmentQuery = useEquipment({ page: 1, limit: 100 });
  const chemicals = chemicalsQuery.data?.data ?? [];
  const availableChemicals = chemicals.filter(
    (chemical) => getChemicalBookingBlockReason(chemical) === null,
  );
  const hiddenChemicalCount = chemicals.length - availableChemicals.length;
  const availableEquipment =
    equipmentQuery.data?.data.filter(
      (item) =>
        Number(item.currentQuantity) > 0 &&
        item.status !== "retired" &&
        item.status !== "broken",
    ) ?? [];
  const filteredEquipment = availableEquipment.filter((item) =>
    `${item.name} ${item.category ?? ""} ${item.serialNumber ?? ""}`
      .toLowerCase()
      .includes(equipmentSearch.trim().toLowerCase()),
  );
  const filteredChemicals = availableChemicals.filter((chemical) =>
    `${chemical.name} ${chemical.formula ?? ""}`
      .toLowerCase()
      .includes(chemicalSearch.trim().toLowerCase()),
  );
  const selectedChemical = chemicals.find((item) => item.id === chemicalId);
  const selectedEquipment = availableEquipment.find(
    (item) => item.id === equipmentId,
  );
  const selectedItem =
    tab === "chemicals" ? selectedChemical : selectedEquipment;
  const lowStock =
    selectedChemical?.status === "low" ||
    selectedChemical?.status === "critical";

  function clearItemError(
    item: Pick<BookingItem, "chemicalId" | "equipmentId"> | undefined,
  ) {
    if (!item) return;
    const key = bookingItemKey(item);
    setRowErrors((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
    onInvalidItemKeysChange(invalidItemKeys.filter((itemKey) => itemKey !== key));
  }

  useEffect(() => {
    if (chemicalsQuery.error) {
      toast.error(`Could not load chemicals: ${chemicalsQuery.error.message}`);
    }
  }, [chemicalsQuery.error]);

  useEffect(() => {
    if (equipmentQuery.error) {
      toast.error(`Could not load equipment: ${equipmentQuery.error.message}`);
    }
  }, [equipmentQuery.error]);

  function addChemical() {
    if (!selectedChemical) {
      setMessage("Select a chemical and enter a quantity greater than zero.");
      return;
    }
    const unusableReason = getChemicalBookingBlockReason(selectedChemical);
    if (unusableReason) {
      setMessage(
        unusableReason === "expired"
          ? `Chemical ${selectedChemical.name} has expired and cannot be booked.`
          : unusableReason === "expiring_soon"
            ? `Chemical ${selectedChemical.name} expires within 30 days and cannot be booked.`
            : `Chemical ${selectedChemical.name} is out of stock.`,
      );
      return;
    }
    const available = Number(selectedChemical.currentQuantity);
    const parsedQuantity = quantitySchema(
      available,
      selectedChemical.unit,
    ).safeParse(quantity);
    if (!parsedQuantity.success) {
      setQuantityError(
        parsedQuantity.error.issues[0]?.message ?? "Invalid quantity.",
      );
      return;
    }
    const numericQuantity = parsedQuantity.data;
    if (
      numericQuantity > 999_999_999.999 ||
      Number(numericQuantity.toFixed(3)) !== numericQuantity
    ) {
      setMessage("Chemical quantity must have at most 3 decimal places.");
      return;
    }
    const duplicateIndex = items.findIndex(
      (item) => item.chemicalId === selectedChemical.id,
    );
    if (duplicateIndex >= 0) {
      const mergedQuantity = Number(
        (Number(items[duplicateIndex].quantity) + numericQuantity).toFixed(3),
      );
      if (mergedQuantity > available) {
        const key = bookingItemKey(items[duplicateIndex]);
        setRowErrors((current) => ({
          ...current,
          [key]: `Exceeds available stock: max ${available.toLocaleString()} ${selectedChemical.unit}`,
        }));
        return;
      }
      onChange(
        items.map((item, index) =>
          index === duplicateIndex
            ? {
                ...item,
                quantity: mergedQuantity,
                chemical: selectedChemical,
              }
            : item,
        ),
      );
    } else {
      if (items.length >= 20) {
        setMessage("A booking can include at most 20 items.");
        return;
      }
      onChange([
        ...items,
        {
          chemicalId: selectedChemical.id,
          quantity: numericQuantity,
          unit: selectedChemical.unit,
          chemical: selectedChemical,
        },
      ]);
    }
    setRowErrors({});
    setChemicalId("");
    setChemicalSearch("");
    setQuantity("");
    setQuantityError("");
    setMessage("");
  }

  function addEquipment() {
    if (!selectedEquipment) {
      setMessage(
        "Select equipment and enter a quantity greater than zero.",
      );
      return;
    }
    const unit = selectedEquipment.unit || "pcs";
    const available = Number(selectedEquipment.currentQuantity);
    const parsedQuantity = quantitySchema(available, unit).safeParse(quantity);
    if (!parsedQuantity.success) {
      setQuantityError(
        parsedQuantity.error.issues[0]?.message ?? "Invalid quantity.",
      );
      return;
    }
    const numericQuantity = parsedQuantity.data;
    if (!Number.isInteger(numericQuantity)) {
      setMessage("Equipment quantity must be a whole number.");
      return;
    }
    const duplicateIndex = items.findIndex(
      (item) => item.equipmentId === selectedEquipment.id,
    );
    if (duplicateIndex >= 0) {
      const mergedQuantity = Number(
        (Number(items[duplicateIndex].quantity) + numericQuantity).toFixed(3),
      );
      if (mergedQuantity > available) {
        const key = bookingItemKey(items[duplicateIndex]);
        setRowErrors((current) => ({
          ...current,
          [key]: `Exceeds available stock: max ${available.toLocaleString()} ${unit}`,
        }));
        return;
      }
      onChange(
        items.map((item, index) =>
          index === duplicateIndex
            ? {
                ...item,
                quantity: mergedQuantity,
                unit,
                equipment: selectedEquipment,
              }
            : item,
        ),
      );
    } else {
      if (items.length >= 20) {
        setMessage("A booking can include at most 20 items.");
        return;
      }
      onChange([
        ...items,
        {
          equipmentId: selectedEquipment.id,
          quantity: numericQuantity,
          unit,
          equipment: selectedEquipment,
        },
      ]);
    }
    setRowErrors({});
    setEquipmentId("");
    setEquipmentSearch("");
    setQuantity("");
    setQuantityError("");
    setMessage("");
  }

  function updateQuantity(value: string) {
    clearItemError(
      tab === "chemicals" && selectedChemical
        ? { chemicalId: selectedChemical.id }
        : tab === "equipment" && selectedEquipment
          ? { equipmentId: selectedEquipment.id }
          : undefined,
    );
    setQuantity(value);
    setMessage("");
    const amount = Number(value);
    if (
      value &&
      selectedItem &&
      Number.isFinite(amount) &&
      amount > Number(selectedItem.currentQuantity)
    ) {
      setQuantityError(
        `Cannot exceed available stock (${Number(
          selectedItem.currentQuantity,
        ).toLocaleString()} ${selectedItem.unit})`,
      );
      return;
    }
    setQuantityError("");
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Specify items to help the technician prepare. Items are optional.
      </p>
      <Tabs
        value={tab}
        onValueChange={(value) => {
          clearItemError(
            tab === "chemicals" && selectedChemical
              ? { chemicalId: selectedChemical.id }
              : tab === "equipment" && selectedEquipment
                ? { equipmentId: selectedEquipment.id }
                : undefined,
          );
          setTab(value);
          setMessage("");
          setQuantity("");
          setQuantityError("");
        }}
      >
        <TabsList className="grid w-full grid-cols-2 md:w-72">
          <TabsTrigger value="chemicals">Chemicals</TabsTrigger>
          <TabsTrigger value="equipment">Equipment</TabsTrigger>
        </TabsList>
        <TabsContent value="chemicals" className="space-y-2">
          {chemicalsQuery.isError && (
            <p className="text-sm text-destructive" role="alert">
              Could not load chemicals: {chemicalsQuery.error.message}
            </p>
          )}
          {chemicalsQuery.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading chemicals…</p>
          ) : (
            <div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
              <div className="min-w-0 space-y-2 md:col-span-4">
                <Input
                  aria-label="Search chemicals"
                  placeholder="Search name or formula"
                  value={chemicalSearch}
                  onChange={(event) => setChemicalSearch(event.target.value)}
                />
              </div>
              <div className="min-w-0 space-y-2 md:col-span-4">
                <label
                  htmlFor="booking-chemical"
                  className="text-sm font-medium"
                >
                  Chemical
                </label>
                <Select
                  value={chemicalId}
                  onValueChange={(value) => {
                    clearItemError(
                      selectedChemical
                        ? { chemicalId: selectedChemical.id }
                        : undefined,
                    );
                    setChemicalId(value);
                    setQuantity("");
                    setQuantityError("");
                    setMessage("");
                  }}
                  disabled={availableChemicals.length === 0}
                >
                  <SelectTrigger id="booking-chemical">
                    <SelectValue placeholder="Select chemical" />
                  </SelectTrigger>
                  <SelectContent>
                    {filteredChemicals.map((chemical) => (
                      <SelectItem key={chemical.id} value={chemical.id}>
                        {chemical.name}
                        {chemical.formula
                          ? ` (${chemical.formula})`
                          : ""} -{" "}
                        {Number(chemical.currentQuantity).toLocaleString()}
                        {chemical.unit} available
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {availableChemicals.length === 0 && chemicalsQuery.isSuccess && (
                  <p className="text-xs text-muted-foreground">
                    No bookable chemicals are currently available.
                  </p>
                )}
              </div>
              <div className="min-w-0 space-y-2 md:col-span-2">
                <label
                  htmlFor="booking-chemical-quantity"
                  className="text-sm font-medium"
                >
                  Quantity{" "}
                  {selectedChemical ? `(${selectedChemical.unit})` : ""}
                </label>
                <Input
                  id="booking-chemical-quantity"
                  type="number"
                  min="0.001"
                  max={selectedChemical?.currentQuantity}
                  step="0.001"
                  value={quantity}
                  onChange={(event) => updateQuantity(event.target.value)}
                />
                {quantityError && tab === "chemicals" && (
                  <p className="text-xs text-destructive" role="alert">
                    {quantityError}
                  </p>
                )}
              </div>
              <Button
                type="button"
                className="w-full md:col-span-2"
                onClick={addChemical}
              >
                <Plus className="mr-2 h-4 w-4" />
                Add item
              </Button>
            </div>
          )}
          {hiddenChemicalCount > 0 && (
            <p className="text-xs text-muted-foreground">
              Some chemicals are hidden because they are expired, expiring
              within 30 days, or out of stock.
            </p>
          )}
          {selectedChemical && lowStock && (
            <p className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
              {selectedChemical.name} is {selectedChemical.status}. The
              technician may need to check stock before approving.
            </p>
          )}
        </TabsContent>
        <TabsContent value="equipment" className="space-y-2">
          {equipmentQuery.isError && (
            <p className="text-sm text-destructive" role="alert">
              Could not load equipment: {equipmentQuery.error.message}
            </p>
          )}
          {equipmentQuery.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading equipment…</p>
          ) : (
            <div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
              <div className="min-w-0 space-y-2 md:col-span-4">
                <Input
                  aria-label="Search equipment"
                  placeholder="Search equipment"
                  value={equipmentSearch}
                  onChange={(event) => setEquipmentSearch(event.target.value)}
                />
              </div>
              <div className="min-w-0 space-y-2 md:col-span-4">
                <label
                  htmlFor="booking-equipment"
                  className="text-sm font-medium"
                >
                  Equipment
                </label>
                <Select
                  value={equipmentId}
                  onValueChange={(value) => {
                    clearItemError(
                      selectedEquipment
                        ? { equipmentId: selectedEquipment.id }
                        : undefined,
                    );
                    setEquipmentId(value);
                    setQuantity("");
                    setQuantityError("");
                    setMessage("");
                  }}
                  disabled={availableEquipment.length === 0}
                >
                  <SelectTrigger id="booking-equipment">
                    <SelectValue placeholder="Select equipment" />
                  </SelectTrigger>
                  <SelectContent>
                    {filteredEquipment.map((equipment) => (
                      <SelectItem key={equipment.id} value={equipment.id}>
                        <EquipmentOption equipment={equipment} />
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {equipmentQuery.isSuccess && availableEquipment.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No available equipment in your school's inventory.
                  </p>
                ) : equipmentQuery.isSuccess && filteredEquipment.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No matching equipment.
                  </p>
                ) : null}
              </div>
              <div className="min-w-0 space-y-2 md:col-span-2">
                <label
                  htmlFor="booking-equipment-quantity"
                  className="text-sm font-medium"
                >
                  Quantity ({selectedEquipment?.unit || "pcs"})
                </label>
                <Input
                  id="booking-equipment-quantity"
                  type="number"
                  min="1"
                  max={selectedEquipment?.currentQuantity}
                  step="1"
                  value={quantity}
                  onChange={(event) => updateQuantity(event.target.value)}
                  disabled={availableEquipment.length === 0}
                />
                {quantityError && tab === "equipment" && (
                  <p className="text-xs text-destructive" role="alert">
                    {quantityError}
                  </p>
                )}
              </div>
              <Button
                type="button"
                className="w-full md:col-span-2"
                onClick={addEquipment}
                disabled={availableEquipment.length === 0}
              >
                <Plus className="mr-2 h-4 w-4" />
                Add item
              </Button>
            </div>
          )}
        </TabsContent>
      </Tabs>
      {message && (
        <p className="text-sm text-destructive" role="alert">
          {message}
        </p>
      )}
      {items.length > 0 && (
        <ul className="space-y-2">
          {items.map((item) => {
            const name =
              item.chemical?.name ?? item.equipment?.name ?? "Unknown item";
            const availableQuantity =
              item.chemical?.currentQuantity ??
              item.equipment?.currentQuantity;
            const available =
              availableQuantity === undefined
                ? null
                : Number(availableQuantity);
            const stockWarning =
              available !== null && Number(item.quantity) > available;
            const chemicalStatus = item.chemical?.status;
            const key = bookingItemKey(item);
            const unusableChemicalMessage = chemicalBlockMessage(item);
            const stockLimitMessage =
              available === null
                ? ""
                : `Exceeds available stock: max ${available.toLocaleString()} ${item.unit}`;
            const rowError =
              rowErrors[key] ??
              (unusableChemicalMessage ||
              (available === null
                ? invalidItemKeys.includes(key)
                  ? "Requested item is no longer available"
                  : ""
                : stockWarning || invalidItemKeys.includes(key)
                  ? stockLimitMessage
                  : ""));
            return (
              <li
                key={key}
                className={`flex items-start justify-between gap-3 rounded-md border p-3 ${
                  rowError ? "border-destructive" : ""
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{name}</p>
                  <p
                    className={`text-xs ${
                      rowError ? "text-destructive" : "text-muted-foreground"
                    }`}
                  >
                    {Number(item.quantity).toLocaleString()} {item.unit}
                  </p>
                  {rowError && (
                    <p className="text-xs text-destructive" role="alert">
                      {rowError}
                    </p>
                  )}
                  {chemicalStatus === "low" || chemicalStatus === "critical" ? (
                    <p className="text-xs text-amber-700 dark:text-amber-300">
                      Chemical stock is {chemicalStatus}.
                    </p>
                  ) : null}
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${name}`}
                  onClick={() => {
                    onChange(
                      items.filter(
                        (currentItem) => bookingItemKey(currentItem) !== key,
                      ),
                    );
                    setRowErrors((current) => {
                      const next = { ...current };
                      delete next[key];
                      return next;
                    });
                  }}
                >
                  <X className="h-4 w-4" />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
