"use client";

import { useState, type FormEvent } from "react";
import { Car, Loader2, Plus } from "lucide-react";
import {
  Alert,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DataTable,
  FormLabel,
  getSemanticStatusVariant,
  Input,
  Select,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeaderCell,
  TableRow,
  TableScroll,
} from "@/components/ui";

export interface MemberVehiclePassItem {
  id: string;
  passNumber: string | null;
  vehicleRegNumber: string;
  vehicleType: string;
  ownerName: string;
  passCategory: string;
  status: string;
  validUntil: string | null;
  createdAt: string;
}

export function MemberVehiclePassClient({
  initialPasses,
  defaultOwnerName,
}: {
  initialPasses: MemberVehiclePassItem[];
  defaultOwnerName: string;
}) {
  const [passes, setPasses] = useState<MemberVehiclePassItem[]>(initialPasses);
  const [vehicleRegNumber, setVehicleRegNumber] = useState("");
  const [vehicleType, setVehicleType] = useState<"TWO_WHEELER" | "FOUR_WHEELER">("FOUR_WHEELER");
  const [ownerName, setOwnerName] = useState(defaultOwnerName);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/v1/member/vehicle-passes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vehicleRegNumber,
          vehicleType,
          ownerName,
          passCategory: "STANDARD",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.data) {
        setFeedback({
          type: "error",
          text: json.error?.message ?? "Failed to submit vehicle pass request.",
        });
        return;
      }
      setPasses((prev) => [json.data, ...prev]);
      setVehicleRegNumber("");
      setFeedback({
        type: "success",
        text: `Vehicle e-Pass application${json.data.passNumber ? ` ${json.data.passNumber}` : ""} submitted for approval.`,
      });
    } catch {
      setFeedback({ type: "error", text: "Network error submitting vehicle pass." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-[#3979D5]" aria-hidden="true" />
            <CardTitle>Apply for Court Campus Vehicle e-Pass</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {feedback ? (
              <Alert tone={feedback.type === "success" ? "success" : "error"}>
                {feedback.text}
              </Alert>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <FormLabel>Registration Number</FormLabel>
                <Input
                  required
                  minLength={5}
                  maxLength={30}
                  value={vehicleRegNumber}
                  onChange={(e) => setVehicleRegNumber(e.target.value.toUpperCase())}
                  placeholder="UP32AB1234"
                  className="mt-1.5 font-mono"
                />
              </div>

              <div>
                <FormLabel>Vehicle Type</FormLabel>
                <Select
                  value={vehicleType}
                  onChange={(e) =>
                    setVehicleType(e.target.value as "TWO_WHEELER" | "FOUR_WHEELER")
                  }
                  className="mt-1.5"
                >
                  <option value="FOUR_WHEELER">Four Wheeler (Car / SUV)</option>
                  <option value="TWO_WHEELER">Two Wheeler (Motorcycle / Scooter)</option>
                </Select>
              </div>

              <div>
                <FormLabel>Registered Owner Name</FormLabel>
                <Input
                  required
                  minLength={2}
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  className="mt-1.5"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#3979D5] px-4 text-xs font-semibold text-white transition hover:bg-[#2D67BC] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Car className="h-3.5 w-3.5" />
              )}
              <span>{submitting ? "Submitting..." : "Submit Pass Application"}</span>
            </button>
          </form>
        </CardContent>
      </Card>

      <TableContainer>
        <div className="border-b border-[#E2E7EE] bg-white px-5 py-4">
          <h2 className="text-base font-semibold tracking-tight text-[#202631]">
            My Registered Vehicle Passes
          </h2>
        </div>

        {passes.length === 0 ? (
          <p className="p-6 text-sm text-[#697586]">No vehicle pass applications recorded yet.</p>
        ) : (
          <TableScroll>
            <DataTable>
              <TableHead>
                <tr>
                  <TableHeaderCell>Pass No.</TableHeaderCell>
                  <TableHeaderCell>Vehicle Reg.</TableHeaderCell>
                  <TableHeaderCell>Type</TableHeaderCell>
                  <TableHeaderCell>Owner</TableHeaderCell>
                  <TableHeaderCell>Status</TableHeaderCell>
                  <TableHeaderCell>Valid Until</TableHeaderCell>
                </tr>
              </TableHead>
              <TableBody>
                {passes.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono font-semibold text-[#202631]">
                      {p.passNumber ?? "Pending Issuance"}
                    </TableCell>
                    <TableCell className="font-mono font-medium">{p.vehicleRegNumber}</TableCell>
                    <TableCell className="text-[#697586]">
                      {p.vehicleType.replace("_", " ")}
                    </TableCell>
                    <TableCell>{p.ownerName}</TableCell>
                    <TableCell>
                      <Badge variant={getSemanticStatusVariant(p.status)} dot>
                        {p.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-[#697586]">
                      {p.validUntil ? p.validUntil.slice(0, 10) : "Pending"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </DataTable>
          </TableScroll>
        )}
      </TableContainer>
    </div>
  );
}
