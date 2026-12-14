import moment from "moment";

export const parseLoginResponse = (data) => {
  if (!data || typeof data.token !== "string" || !data.token.trim()) {
    throw new Error("Login response does not contain a valid token.");
  }

  if (!data.user || typeof data.user !== "object" || data.user.id == null) {
    throw new Error("Login response does not contain a valid user.");
  }

  const company =
    data.user.company && typeof data.user.company === "object"
      ? data.user.company
      : null;
  const companySettings = Array.isArray(company?.companieSettings)
    ? company.companieSettings.flatMap((item) => (Array.isArray(item) ? item : [item]))
    : [];
  const settings = companySettings.filter(
    (setting) => setting && typeof setting === "object"
  );
  const campaignsSetting = settings.find(
    (setting) => setting.key === "campaignsEnabled"
  );
  const signMessageSetting = settings.find(
    (setting) => setting.key === "sendSignMessage"
  );
  const signMessageValue =
    signMessageSetting?.value ?? settings.find((setting) => setting.sendSignMessage != null)?.sendSignMessage;

  if (campaignsSetting?.value === "true") {
    localStorage.setItem("cshow", null);
  }
  if (signMessageValue != null) {
    localStorage.setItem("sendSignMessage", signMessageValue === "enabled");
  }

  const dueDate = company?.dueDate ? moment(company.dueDate) : null;
  if (dueDate && !dueDate.isValid()) {
    throw new Error("Login response contains an invalid company due date.");
  }

  return {
    token: data.token,
    user: data.user,
    company,
    dueDate,
    subscriptionExpired:
      Number(company?.id) !== 1 && Boolean(dueDate && moment().isAfter(dueDate)),
  };
};
